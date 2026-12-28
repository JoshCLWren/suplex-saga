from pathlib import Path
import sys
import unittest
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import hair_from_doll as hf

ROOT = HERE.parents[2]


class HairFromDollTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        face = np.asarray(Image.open(ROOT/'assets/sprites/doll/faces.webp').convert('RGBA'), dtype=np.float32)/255
        hair = np.asarray(Image.open(ROOT/'assets/sprites/doll/hair.webp').convert('RGBA'), dtype=np.float32)/255
        cls.face = face[:384,:384]
        cls.styles = hf.styles(hair,cls.face)

    def test_all_existing_styles_preserved(self):
        self.assertEqual(len(self.styles),11)
        self.assertEqual(len({s.rgba.tobytes() for s in self.styles}),11)
        self.assertGreater(self.styles[0].above_crown,0)
        self.assertGreater(self.styles[1].below_chin,0)

    def test_even_opaque_source_cannot_cover_face_or_neck(self):
        style = hf.HairStyle(np.ones((384,384,4),dtype=np.float32),0,0,False)
        x=np.array([0,.4,.6,0,.9]); y=np.array([.48,.56,.73,.88,1.02]); front=np.array([.95,.92,.75,.94,.1]); normals=np.tile([0,-1,0],(5,1))
        _,alpha=hf.sample(style,self.face,x,y,front,normals,.48)
        np.testing.assert_array_equal(alpha,np.zeros(5))

    def test_actual_masks_select_distinct_scalp_patterns(self):
        x,y,front=np.meshgrid(np.linspace(0,1,17),np.linspace(0,.72,23),np.linspace(0,1,17)); x,y,front=[a.ravel() for a in (x,y,front)]
        normals=np.stack((x,-(front-.5)*2,np.maximum(0,1-y)),axis=1)
        normals/=np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1e-7)
        masks=[hf.sample(s,self.face,x,y,front,normals,.48)[1]>.5 for s in self.styles]
        self.assertTrue(all(m.any() for m in masks))
        self.assertEqual(len({m.tobytes() for m in masks}),11)

    def test_polygon_centroid_cannot_hide_unsafe_corner(self):
        a=np.array([[.9,.9,.9,.9],[.9,.9,.9,.9],[.1,.9,.9,.9]])
        safe=np.array([[1,1,1,1],[1,1,0,1],[1,1,1,1]])
        np.testing.assert_array_equal(hf.select_polygons(a,safe),[True,False,False])


if __name__=='__main__':unittest.main()
