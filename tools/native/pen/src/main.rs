//! Author-time penetration server for `pnpm move:solve`. A long-lived process that skins two bodies, builds a BVH over
//! each, finds every intersecting triangle pair and reports, per body-region pair, the crossing count, the deepest
//! vertex-inside depth and the separation vector: the same reading as tools/moves/penetration.ts, in native code.
//! Talks to Node over two FIFOs with length-free binary messages (little endian). No dependencies.
use std::fs::File;
use std::io::{Read, Write, BufReader, BufWriter};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::Mutex;

type V = [f64; 3];
#[inline] fn sub(a: V, b: V) -> V { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
#[inline] fn add(a: V, b: V) -> V { [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
#[inline] fn mul(a: V, s: f64) -> V { [a[0] * s, a[1] * s, a[2] * s] }
#[inline] fn dot(a: V, b: V) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
#[inline] fn cross(a: V, b: V) -> V { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }

struct Mesh { nv: usize, base: Vec<f64>, idx: Vec<u16>, w: Vec<f32>, corners: Vec<u32>, nbones: usize }
struct Node { lo: V, hi: V, left: u32, right: u32, start: u32, count: u32 }
#[derive(Default)]
struct Body {
    meshes: Vec<Mesh>,
    region: Vec<u8>,
    // Per sample:
    verts: Vec<V>,
    tri: Vec<[u32; 3]>,
    order: Vec<u32>,
    nodes: Vec<Node>,
    finite: bool,
}

impl Body {
    fn skin(&mut self, mats: &[Vec<f64>]) {
        // mats[m] = W (16) then nbones * 16.
        self.verts.clear();
        self.tri.clear();
        self.finite = true;
        let mut vbase = 0u32;
        for (m, mesh) in self.meshes.iter().enumerate() {
            let wm = &mats[m][0..16];
            for i in 0..mesh.nv {
                let p = [mesh.base[i * 3], mesh.base[i * 3 + 1], mesh.base[i * 3 + 2]];
                let mut a = [0.0; 3];
                for j in 0..4 {
                    let w = mesh.w[i * 4 + j] as f64;
                    if w == 0.0 { continue; }
                    let b = mesh.idx[i * 4 + j] as usize;
                    if b >= mesh.nbones { continue; }
                    let mm = &mats[m][16 + b * 16..16 + b * 16 + 16];
                    a[0] += w * (mm[0] * p[0] + mm[4] * p[1] + mm[8] * p[2] + mm[12]);
                    a[1] += w * (mm[1] * p[0] + mm[5] * p[1] + mm[9] * p[2] + mm[13]);
                    a[2] += w * (mm[2] * p[0] + mm[6] * p[1] + mm[10] * p[2] + mm[14]);
                }
                let o = [
                    wm[0] * a[0] + wm[4] * a[1] + wm[8] * a[2] + wm[12],
                    wm[1] * a[0] + wm[5] * a[1] + wm[9] * a[2] + wm[13],
                    wm[2] * a[0] + wm[6] * a[1] + wm[10] * a[2] + wm[14],
                ];
                if !(o[0].is_finite() && o[1].is_finite() && o[2].is_finite()) { self.finite = false; }
                self.verts.push(o);
            }
            for t in mesh.corners.chunks_exact(3) { self.tri.push([t[0] + vbase, t[1] + vbase, t[2] + vbase]); }
            vbase += mesh.nv as u32;
        }
    }
    fn tv(&self, t: usize) -> [V; 3] { let c = self.tri[t]; [self.verts[c[0] as usize], self.verts[c[1] as usize], self.verts[c[2] as usize]] }
    fn build(&mut self) {
        let n = self.tri.len();
        self.order = (0..n as u32).collect();
        self.nodes.clear();
        if n == 0 { return; }
        let cent: Vec<V> = (0..n).map(|t| { let v = self.tv(t); mul(add(add(v[0], v[1]), v[2]), 1.0 / 3.0) }).collect();
        self.nodes.reserve(2 * n / 4 + 2);
        self.split(0, n, &cent);
    }
    fn split(&mut self, s: usize, e: usize, cent: &[V]) -> u32 {
        let id = self.nodes.len() as u32;
        let mut lo = [f64::INFINITY; 3]; let mut hi = [f64::NEG_INFINITY; 3];
        for k in s..e { let v = self.tv(self.order[k] as usize); for p in v { for a in 0..3 { lo[a] = lo[a].min(p[a]); hi[a] = hi[a].max(p[a]); } } }
        self.nodes.push(Node { lo, hi, left: 0, right: 0, start: s as u32, count: (e - s) as u32 });
        if e - s <= 8 { return id; }
        let (mut clo, mut chi) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
        for k in s..e { let c = cent[self.order[k] as usize]; for a in 0..3 { clo[a] = clo[a].min(c[a]); chi[a] = chi[a].max(c[a]); } }
        let ext = [chi[0] - clo[0], chi[1] - clo[1], chi[2] - clo[2]];
        let axis = if ext[0] >= ext[1] && ext[0] >= ext[2] { 0 } else if ext[1] >= ext[2] { 1 } else { 2 };
        if ext[axis] <= 0.0 { return id; }
        let mid = (s + e) / 2;
        self.order[s..e].select_nth_unstable_by(mid - s, |a, b| cent[*a as usize][axis].partial_cmp(&cent[*b as usize][axis]).unwrap());
        let l = self.split(s, mid, cent);
        let r = self.split(mid, e, cent);
        let n = &mut self.nodes[id as usize];
        n.left = l; n.right = r; n.count = 0;
        id
    }
}

fn boxes_overlap(a: &Node, b: &Node) -> bool {
    a.lo[0] <= b.hi[0] && a.hi[0] >= b.lo[0] && a.lo[1] <= b.hi[1] && a.hi[1] >= b.lo[1] && a.lo[2] <= b.hi[2] && a.hi[2] >= b.lo[2]
}

// ---- triangle / triangle (Moller 1997, with a coplanar fallback) ----
fn tri_tri(a: &[V; 3], b: &[V; 3]) -> bool {
    let n2 = cross(sub(b[1], b[0]), sub(b[2], b[0]));
    let d2 = -dot(n2, b[0]);
    let da = [dot(n2, a[0]) + d2, dot(n2, a[1]) + d2, dot(n2, a[2]) + d2];
    let scale = 1e-12 * (dot(n2, n2).sqrt() + 1e-30);
    let da = da.map(|x| if x.abs() < scale { 0.0 } else { x });
    if (da[0] > 0.0 && da[1] > 0.0 && da[2] > 0.0) || (da[0] < 0.0 && da[1] < 0.0 && da[2] < 0.0) { return false; }
    let n1 = cross(sub(a[1], a[0]), sub(a[2], a[0]));
    let d1 = -dot(n1, a[0]);
    let db = [dot(n1, b[0]) + d1, dot(n1, b[1]) + d1, dot(n1, b[2]) + d1];
    let scale1 = 1e-12 * (dot(n1, n1).sqrt() + 1e-30);
    let db = db.map(|x| if x.abs() < scale1 { 0.0 } else { x });
    if (db[0] > 0.0 && db[1] > 0.0 && db[2] > 0.0) || (db[0] < 0.0 && db[1] < 0.0 && db[2] < 0.0) { return false; }
    if da == [0.0; 3] { return coplanar(a, b, n1); }
    let dir = cross(n1, n2);
    let mut ax = 0; let mut m = dir[0].abs();
    if dir[1].abs() > m { ax = 1; m = dir[1].abs(); }
    if dir[2].abs() > m { ax = 2; }
    let pa = [a[0][ax], a[1][ax], a[2][ax]];
    let pb = [b[0][ax], b[1][ax], b[2][ax]];
    let ia = interval(pa, da); let ib = interval(pb, db);
    match (ia, ib) { (Some((a0, a1)), Some((b0, b1))) => a0.max(b0) <= a1.min(b1), _ => false }
}
fn interval(p: [f64; 3], d: [f64; 3]) -> Option<(f64, f64)> {
    // Find the vertex on its own side of the plane.
    let (i, j, k) = if d[0] * d[1] > 0.0 { (2, 0, 1) } else if d[0] * d[2] > 0.0 { (1, 0, 2) } else if d[1] * d[2] > 0.0 || d[0] != 0.0 { (0, 1, 2) } else if d[1] != 0.0 { (1, 0, 2) } else if d[2] != 0.0 { (2, 0, 1) } else { return None };
    let t1 = p[j] + (p[i] - p[j]) * d[j] / (d[j] - d[i]);
    let t2 = p[k] + (p[i] - p[k]) * d[k] / (d[k] - d[i]);
    Some(if t1 < t2 { (t1, t2) } else { (t2, t1) })
}
fn coplanar(a: &[V; 3], b: &[V; 3], n: V) -> bool {
    let (i0, i1) = { let an = [n[0].abs(), n[1].abs(), n[2].abs()]; if an[0] >= an[1] && an[0] >= an[2] { (1, 2) } else if an[1] >= an[2] { (0, 2) } else { (0, 1) } };
    let p = |v: V| [v[i0], v[i1]];
    let (a2, b2) = ([p(a[0]), p(a[1]), p(a[2])], [p(b[0]), p(b[1]), p(b[2])]);
    let seg = |p1: [f64; 2], p2: [f64; 2], q1: [f64; 2], q2: [f64; 2]| {
        let o = |a: [f64; 2], b: [f64; 2], c: [f64; 2]| (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        o(p1, p2, q1) * o(p1, p2, q2) <= 0.0 && o(q1, q2, p1) * o(q1, q2, p2) <= 0.0
    };
    for i in 0..3 { for j in 0..3 { if seg(a2[i], a2[(i + 1) % 3], b2[j], b2[(j + 1) % 3]) { return true; } } }
    let inside = |t: &[[f64; 2]; 3], q: [f64; 2]| {
        let o = |a: [f64; 2], b: [f64; 2], c: [f64; 2]| (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        let (s0, s1, s2) = (o(t[0], t[1], q), o(t[1], t[2], q), o(t[2], t[0], q));
        (s0 >= 0.0 && s1 >= 0.0 && s2 >= 0.0) || (s0 <= 0.0 && s1 <= 0.0 && s2 <= 0.0)
    };
    inside(&a2, b2[0]) || inside(&b2, a2[0])
}

// ---- closest point on triangle (Ericson) ----
fn closest_on_tri(p: V, t: &[V; 3]) -> V {
    let (a, b, c) = (t[0], t[1], t[2]);
    let (ab, ac, ap) = (sub(b, a), sub(c, a), sub(p, a));
    let (d1, d2) = (dot(ab, ap), dot(ac, ap));
    if d1 <= 0.0 && d2 <= 0.0 { return a; }
    let bp = sub(p, b); let (d3, d4) = (dot(ab, bp), dot(ac, bp));
    if d3 >= 0.0 && d4 <= d3 { return b; }
    let vc = d1 * d4 - d3 * d2;
    if vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0 { return add(a, mul(ab, d1 / (d1 - d3))); }
    let cp = sub(p, c); let (d5, d6) = (dot(ab, cp), dot(ac, cp));
    if d6 >= 0.0 && d5 <= d6 { return c; }
    let vb = d5 * d2 - d1 * d6;
    if vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0 { return add(a, mul(ac, d2 / (d2 - d6))); }
    let va = d3 * d6 - d5 * d4;
    if va <= 0.0 && (d4 - d3) >= 0.0 && (d5 - d6) >= 0.0 { return add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6)))); }
    let denom = 1.0 / (va + vb + vc);
    add(a, add(mul(ab, vb * denom), mul(ac, vc * denom)))
}
fn box_dist2(n: &Node, p: V) -> f64 {
    let mut d = 0.0;
    for a in 0..3 { let x = if p[a] < n.lo[a] { n.lo[a] - p[a] } else if p[a] > n.hi[a] { p[a] - n.hi[a] } else { 0.0 }; d += x * x; }
    d
}
/// Nearest triangle to p: (distance, triangle, closest point).
fn nearest(b: &Body, p: V) -> Option<(f64, usize, V)> {
    if b.nodes.is_empty() { return None; }
    let mut best = (f64::INFINITY, usize::MAX, [0.0; 3]);
    let mut stack = vec![0u32];
    while let Some(ni) = stack.pop() {
        let n = &b.nodes[ni as usize];
        if box_dist2(n, p) >= best.0 { continue; }
        if n.count > 0 {
            for k in n.start..n.start + n.count {
                let t = b.order[k as usize] as usize;
                let q = closest_on_tri(p, &b.tv(t));
                let d = sub(p, q); let d2 = dot(d, d);
                if d2 < best.0 { best = (d2, t, q); }
            }
        } else {
            let (l, r) = (&b.nodes[n.left as usize], &b.nodes[n.right as usize]);
            // Nearer child last so it pops first.
            if box_dist2(l, p) < box_dist2(r, p) { stack.push(n.right); stack.push(n.left); } else { stack.push(n.left); stack.push(n.right); }
        }
    }
    if best.1 == usize::MAX { None } else { Some((best.0.sqrt(), best.1, best.2)) }
}
/// Depth of p inside body `b` (None when outside) and the vector out of it.
fn inside(b: &Body, p: V) -> Option<(f64, V)> {
    let (dist, t, q) = nearest(b, p)?;
    let tv = b.tv(t);
    let n = cross(sub(tv[1], tv[0]), sub(tv[2], tv[0]));
    if dot(sub(p, q), n) < 0.0 { Some((dist, sub(q, p))) } else { None }
}

#[derive(Clone)]
struct Row { ra: u8, rb: u8, crossings: u32, penetrating: u32, depth: f64, sep: Option<V>, point: V }

fn read_exact<R: Read>(r: &mut R, n: usize) -> Vec<u8> { let mut v = vec![0u8; n]; r.read_exact(&mut v).expect("read"); v }
fn rd_u32<R: Read>(r: &mut R) -> u32 { let mut b = [0u8; 4]; r.read_exact(&mut b).expect("read"); u32::from_le_bytes(b) }
fn rd_u64<R: Read>(r: &mut R) -> u64 { let mut b = [0u8; 8]; r.read_exact(&mut b).expect("read"); u64::from_le_bytes(b) }
fn rd_f64<R: Read>(r: &mut R) -> f64 { f64::from_bits(rd_u64(r)) }
fn rd_f64s<R: Read>(r: &mut R, n: usize) -> Vec<f64> { read_exact(r, n * 8).chunks_exact(8).map(|c| f64::from_le_bytes(c.try_into().unwrap())).collect() }

fn measure(bodies: &mut [Body; 2], mats: &[Vec<Vec<f64>>; 2], budget: u64, tol: f64, threads: usize) -> (u8, u64, Vec<Row>) {
    for k in 0..2 { bodies[k].skin(&mats[k]); }
    if !bodies[0].finite || !bodies[1].finite { return (2, 0, vec![]); }
    let (a, b) = bodies.split_at_mut(1);
    let (a, b) = (&mut a[0], &mut b[0]);
    std::thread::scope(|s| { s.spawn(|| a.build()); b.build(); });
    let (a, b): (&Body, &Body) = (a, b);
    if a.nodes.is_empty() || b.nodes.is_empty() { return (0, 0, vec![]); }
    if !boxes_overlap(&a.nodes[0], &b.nodes[0]) { return (0, 0, vec![]); }
    // Frontier of node pairs, processed by worker threads.
    let mut frontier = vec![(0u32, 0u32)];
    for _ in 0..6 {
        let mut next = vec![];
        for (x, y) in frontier {
            let (nx, ny) = (&a.nodes[x as usize], &b.nodes[y as usize]);
            if nx.count > 0 && ny.count > 0 { next.push((x, y)); continue; }
            let (xs, ys): (Vec<u32>, Vec<u32>) = (
                if nx.count > 0 { vec![x] } else { vec![nx.left, nx.right] },
                if ny.count > 0 { vec![y] } else { vec![ny.left, ny.right] },
            );
            for &i in &xs { for &j in &ys { if boxes_overlap(&a.nodes[i as usize], &b.nodes[j as usize]) { next.push((i, j)); } } }
        }
        frontier = next;
        if frontier.len() >= 256 { break; }
    }
    let tested = AtomicU64::new(0);
    let cursor = AtomicUsize::new(0);
    let merged: Mutex<Vec<Row>> = Mutex::new(vec![]);
    let work = || {
        let mut rows: Vec<Row> = vec![];
        loop {
            let i = cursor.fetch_add(1, Ordering::Relaxed);
            if i >= frontier.len() { break; }
            let mut stack = vec![frontier[i]];
            while let Some((x, y)) = stack.pop() {
                if tested.load(Ordering::Relaxed) >= budget { break; }
                let (nx, ny) = (&a.nodes[x as usize], &b.nodes[y as usize]);
                if !boxes_overlap(nx, ny) { continue; }
                if nx.count > 0 && ny.count > 0 {
                    for p in nx.start..nx.start + nx.count {
                        let ta = a.order[p as usize] as usize; let va = a.tv(ta);
                        for q in ny.start..ny.start + ny.count {
                            tested.fetch_add(1, Ordering::Relaxed);
                            let tb = b.order[q as usize] as usize; let vb = b.tv(tb);
                            if !tri_tri(&va, &vb) { continue; }
                            let (ra, rb) = (a.region[ta], b.region[tb]);
                            let mut depth = 0.0; let mut sep: Option<V> = None;
                            for v in va { if let Some((d, e)) = inside(b, v) { if d > depth { depth = d; sep = Some(e); } } }
                            for v in vb { if let Some((d, e)) = inside(a, v) { if d > depth { depth = d; sep = Some(mul(e, -1.0)); } } }
                            let pt = mul(add(va[0], vb[0]), 0.5);
                            let row = match rows.iter_mut().find(|r| r.ra == ra && r.rb == rb) { Some(r) => r, None => { rows.push(Row { ra, rb, crossings: 0, penetrating: 0, depth: 0.0, sep: None, point: pt }); rows.last_mut().unwrap() } };
                            row.crossings += 1;
                            if depth > tol { row.penetrating += 1; }
                            if depth >= row.depth { row.depth = depth; if sep.is_some() { row.sep = sep; } row.point = pt; }
                        }
                    }
                } else if nx.count > 0 { stack.push((x, ny.left)); stack.push((x, ny.right)); }
                else if ny.count > 0 { stack.push((nx.left, y)); stack.push((nx.right, y)); }
                else {
                    // Descend the larger box.
                    let vol = |n: &Node| (n.hi[0] - n.lo[0]) * (n.hi[1] - n.lo[1]) * (n.hi[2] - n.lo[2]);
                    if vol(nx) >= vol(ny) { stack.push((nx.left, y)); stack.push((nx.right, y)); } else { stack.push((x, ny.left)); stack.push((x, ny.right)); }
                }
            }
        }
        let mut m = merged.lock().unwrap();
        for r in rows {
            match m.iter_mut().find(|q| q.ra == r.ra && q.rb == r.rb) {
                Some(q) => { q.crossings += r.crossings; q.penetrating += r.penetrating; if r.depth >= q.depth { q.depth = r.depth; if r.sep.is_some() { q.sep = r.sep; } q.point = r.point; } }
                None => m.push(r),
            }
        }
    };
    std::thread::scope(|s| { for _ in 1..threads { s.spawn(&work); } work(); });
    let mut rows = merged.into_inner().unwrap();
    rows.sort_by(|x, y| y.depth.partial_cmp(&x.depth).unwrap());
    let t = tested.load(Ordering::Relaxed);
    (if t >= budget { 1 } else { 0 }, t, rows)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let threads = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1);
    let mut input = BufReader::with_capacity(1 << 20, File::open(&args[1]).expect("open in"));
    let mut output = BufWriter::new(File::options().write(true).open(&args[2]).expect("open out"));
    let mut bodies: [Body; 2] = [Body::default(), Body::default()];
    loop {
        let mut cmd = [0u8; 1];
        if input.read_exact(&mut cmd).is_err() { break; }
        match cmd[0] {
            1 => {
                let id = read_exact(&mut input, 1)[0] as usize;
                let nm = rd_u32(&mut input) as usize;
                let mut meshes = vec![]; let mut corners_total = 0usize;
                for _ in 0..nm {
                    let nv = rd_u32(&mut input) as usize; let nc = rd_u32(&mut input) as usize; let nb = rd_u32(&mut input) as usize;
                    let base = rd_f64s(&mut input, nv * 3);
                    let idx: Vec<u16> = read_exact(&mut input, nv * 8).chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
                    let w: Vec<f32> = read_exact(&mut input, nv * 16).chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
                    let corners: Vec<u32> = read_exact(&mut input, nc * 4).chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect();
                    corners_total += nc / 3;
                    meshes.push(Mesh { nv, base, idx, w, corners, nbones: nb });
                }
                bodies[id].region = read_exact(&mut input, corners_total);
                bodies[id].meshes = meshes;
                output.write_all(&[1]).unwrap(); output.flush().unwrap();
            }
            2 => {
                let budget = rd_u64(&mut input); let tol = rd_f64(&mut input);
                let mut mats: [Vec<Vec<f64>>; 2] = [vec![], vec![]];
                for k in 0..2 { for m in 0..bodies[k].meshes.len() { let nb = bodies[k].meshes[m].nbones; mats[k].push(rd_f64s(&mut input, 16 + nb * 16)); } }
                let (status, tested, rows) = measure(&mut bodies, &mats, budget, tol, threads);
                output.write_all(&[status]).unwrap();
                output.write_all(&tested.to_le_bytes()).unwrap();
                output.write_all(&(rows.len() as u32).to_le_bytes()).unwrap();
                for r in rows {
                    output.write_all(&[r.ra, r.rb]).unwrap();
                    output.write_all(&r.crossings.to_le_bytes()).unwrap(); output.write_all(&r.penetrating.to_le_bytes()).unwrap();
                    output.write_all(&r.depth.to_le_bytes()).unwrap();
                    output.write_all(&[r.sep.is_some() as u8]).unwrap();
                    for v in r.sep.unwrap_or([0.0; 3]) { output.write_all(&v.to_le_bytes()).unwrap(); }
                    for v in r.point { output.write_all(&v.to_le_bytes()).unwrap(); }
                }
                output.flush().unwrap();
            }
            _ => break,
        }
    }
}
