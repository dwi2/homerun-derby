# Parks

What each stadium is: its distances, walls, seats and colours, and the shape they make. The physics and the graphics both work from this. The drawing is in `../stadium/`.

Like `../rules/`, nothing here knows about drawing, sound or the page. It may import only `../config.js`.

| File | Job |
|---|---|
| `parks.js` | A description of each stadium, and the `PARKS` list |
| `ballpark.js` | The shape of the walls, stands and dugouts |
| `field.js` | The fence: how far it is, fair or foul, and whether a ball cleared it |

To add a stadium, write another description in `parks.js` and add it to `PARKS`. If it has parts that no other stadium has, draw them in their own file in `../stadium/`.
