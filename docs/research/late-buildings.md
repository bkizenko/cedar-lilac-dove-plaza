# Buildings of the later ages: what they are drawn from

Code: `src/scene/build3d/late/`. The forms are mixed anew for the game's own fourteen peoples; no model is a copy of one building.
Each line under "Read" was read at the source for this work. Everything under "Not checked" comes from general knowledge and is [UNVERIFIED].

## Read
| Source | What it says | Where it is used |
|---|---|---|
| Weald & Downland Living Museum, house from North Cray (wealddown.co.uk) | Timber hall house of four bays with a jetty, elm among the timbers, timbers painted red, a shop | Brythen medieval homes: jetty, frame drawn on the front, shop at street level |
| US National Park Service, Boott Mills, Lowell (nps.gov) | Mills of four storeys and attic, about 150-160 ft by 40-50 ft, stair towers, a bell, thick brick walls | cottonMill: long narrow block, stair tower with bell |
| UNESCO 385, Old City of Sana'a (whc.unesco.org) | Houses of five to eight storeys, stone below, burnt brick above, white gypsum | Sandrill homes: stone foot, brick upper floors, white bands |
| UNESCO 1361, Historic Jeddah (whc.unesco.org) | Coral stone, wooden roshan bays, tower houses of the 19th century, no courtyard | Nilemark and Sandrill: roshan stacks on the front |
| Urban Redevelopment Authority, Singapore, shophouse (ura.gov.sg) | Two to three storeys, covered five-foot way, 1840s-1960s, clay tiles, louvred French windows | Mekhari industrial homes: arcade, louvred windows |
| McGill University thesis on Shanghai lilong, ch. 3 (mcgill.ca) | Bays of 3.6-4.2 m, two to three storeys, stone gates | Hanrei industrial homes: lane houses, stone gate, court wall |
| UNESCO 59, Bryggen (whc.unesco.org) | Two to three storeys, gables to the harbour, galleries, stone cellars | Skoldar medieval and renaissance: gables to the street, galleries, hoists |
| Dezeen on Freddy Mamani, El Alto | Shops below, a hall, flats, the owner's house on top | Quillan daylight homes: a house on the roof, round windows |

## Not checked [UNVERIFIED]
- When ordinary homes got window glass in each region. In the game only rich medieval homes have it, in small leaded panes; the rest have boards, lattice, oiled cloth or paper.
- All other dates, sizes and customs behind `styles.ts`, `civic.ts` and `industry.ts`.
- The eleven wonders of `wonders.ts` (cathedral, bridge with houses, guild hall, university, locks, bastioned fort, exhibition hall, iron tower, dam, archive, long clock). Their inspirations are named in `src/game/wonderDefs.ts` and marked there too.
- Rail gauge, lamp and pole spacing in `ways.ts` are chosen to read well from the game camera, not taken from a standard.

## Rules of the drawing
- Windows are drawn by the shader on one flat quad (`panes.ts`); they cost two triangles for a whole front.
- A house keeps its plan, colours and door side when floors are added, and when it ages.
- Stages of building and damage (`work.ts`) are cut from the finished model, so every type has them.
- `ways.ts` shows only what the simulation has: laid rail, wired buildings, standing bridges.
