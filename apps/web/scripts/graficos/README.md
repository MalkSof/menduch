# Models and scenes made with Blender

Everything that the games load from `public/assets/*/modelos` comes out of these scripts. There are no
`.blend` files: the shapes are written as code, so a change is a change of numbers.

```bash
python3.13 -m venv v && v/bin/pip install bpy numpy scipy scikit-image numba pillow
export LETRA=AlfaSlabOne-Regular.ttf   # from github.com/google/fonts
v/bin/python construir.py out flaco tana toro amigo guante brazo   # about 3 minutes each person
v/bin/python publico.py out 0 8 && v/bin/python publico.py out juntar
v/bin/python club.py out               # the room, about 10 minutes
v/bin/python construir.py out pibe norma profe vecino vos abierta puno paleta   # see VESTIDOS in gente.py
v/bin/python barrio.py out futbol 3072 28      # also: basquet, tenis
v/bin/python construir.py out luz nico beto     # the dancers
v/bin/python pista.py out 2048 24              # the dance hall
v/bin/python salones.py out ping-pong 2048 28  # also: esgrima
v/bin/python campo.py out cielo 16             # also: arboles, casa
v/bin/python pisos.py out canchita asfalto basquet
```

Each game has its own folder, `public/assets/<game>/modelos`; people and hands go to
`public/assets/comun/gente`, because they play more than one game. The scripts put the name of the place
before the one the game asks for: `ping-pong-club-1.webp` is saved there as `club-1.webp`.

| File           | What it is                                                                     |
| -------------- | ------------------------------------------------------------------------------ |
| `gente.py`     | The people: proportions, faces, hair, clothes. `BOXEADORES` has who is who     |
| `guante.py`    | The boxing glove and the player's arm                                          |
| `construir.py` | From those shapes to a light model with its textures (`comun/modelo.js` reads) |
| `club.py`      | The boxing club, lit, as one wide photograph                                   |
| `publico.py`   | The neighbours on the steps, as flat pictures                                  |
| `mano.py`      | Hands with fingers: open, closed, goalkeeper's gloves; the forearm, the bat    |
| `taller.py`    | Walls, pipes, letters, lights and the camera of the wide photographs           |
| `barrio.py`    | The places in the open air: football, basketball and tennis                    |
| `salones.py`   | The rooms: ping pong and fencing                                               |
| `pista.py`     | The dance hall; its floor of lights is drawn by the game                       |
| `campo.py`     | The golf course: mountains, trees and the club house                           |
| `pisos.py`     | The ground people step on, and the balls                                       |
| `ver.py`       | The studio used to photograph them                                             |

The bones are in the order of `HUESOS`, and the resting pose travels inside the `.bin`. `comun/piel.js`
moves them with the joints of `ping-pong/persona.js`, so any game with a `Persona` can wear one.

`IDIOMA=en` writes the walls in English; those pictures go to `public/assets/en`, and `src/en/addresses.ts`
says which one takes the place of which.

In the games, `comun/lugar.js` puts the photographs over plain walls at the distances they were made at,
and `comun/gente.js` dresses a `Persona`. If you move a camera or a wall, move both.

Files in `/assets` are kept for a year by browsers: a new version needs a new number in its name.
