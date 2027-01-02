// Two occupied, widely separated rows with individually staggered seats.
// Keep each upper body visually distinct from its neighbours even though the
// bleachers have four rows. No audience model appears twice.
export const HALL_FAN_SEATS = [
  ['camille-dorleans', -1.1, 0],
  ['chiharu-mizuno', -2.22, 0],
  ['facundo-salazar', -3.34, 0],
  ['henrik-sorensen', -4.46, 0],
  ['dario-montoya', 1.1, 0],
  ['celeste-broussard', 2.22, 0],
  ['daichi-okada', 3.34, 0],
  ['daiki-morimoto', 4.46, 0],
  ['ari-wibowo', -1.62, 3],
  ['cheyenne-callahan', -2.8, 3],
  ['declan-ironwood', -3.98, 3],
  ['dante-bellini', -5.16, 3],
  ['callum-macleod', 1.62, 3],
  ['akira-hayashi', 2.8, 3],
  ['iker-zubizarreta', 3.98, 3],
  ['haruto-mizuno', 5.16, 3],
] as const;
