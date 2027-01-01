# Models and scenes made with Blender

Everything that the games load from `public/assets/*/modelos` comes out of these scripts. There are no
`.blend` files: the shapes are written as code, so a change is a change of numbers.

```bash
python3.13 -m venv v && v/bin/pip install bpy numpy scipy scikit-image numba pillow
export LETRA=AlfaSlabOne-Regular.ttf   # from github.com/google/fonts
v/bin/python construir.py out flaco tana toro amigo guante brazo   # about 3 minutes each person
v/bin/python publico.py out 0 8 && v/bin/python publico.py out juntar
v/bin/python club.py out               # the room, about 10 minutes
```

| File           | What it is                                                                     |
| -------------- | ------------------------------------------------------------------------------ |
| `gente.py`     | The people: proportions, faces, hair, clothes. `BOXEADORES` has who is who     |
| `guante.py`    | The boxing glove and the player's arm                                          |
| `construir.py` | From those shapes to a light model with its textures (`comun/modelo.js` reads) |
| `club.py`      | The boxing club, lit, as one wide photograph                                   |
| `publico.py`   | The neighbours on the steps, as flat pictures                                  |
| `ver.py`       | The studio used to photograph them                                             |

The bones are in the order of `HUESOS`, and the resting pose travels inside the `.bin`. `comun/piel.js`
moves them with the joints of `ping-pong/persona.js`, so any game with a `Persona` can wear one.

Files in `/assets` are kept for a year by browsers: a new version needs a new number in its name.
