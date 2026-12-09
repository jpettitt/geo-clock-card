# JPL Horizons test vectors

Raw responses from the [JPL Horizons API](https://ssd.jpl.nasa.gov/api/horizons.api),
fetched 2026-12-09, for 20 epochs from 2000 to 2038. `test/moon.test.ts` and
`test/sun.test.ts` check the sublunar and subsolar points and the Moon's lit
fraction against them.

| File | Target | Observer | Quantities |
| --- | --- | --- | --- |
| `moon.txt` | Moon (301) | Earth centre (`500@399`) | 2 (apparent RA/Dec), 10 (illuminated %) |
| `sun.txt` | Sun (10) | Earth centre (`500@399`) | 2 (apparent RA/Dec) |
| `gast.txt` | Moon (301) | 0° E, 0° N, 0 km (`coord@399`) | 7 (local apparent sidereal time = GAST) |

Common parameters: `EPHEM_TYPE='OBSERVER'`, `TLIST_TYPE='JD'`, `TIME_TYPE='UT'`,
`ANG_FORMAT='DEG'`, `CSV_FORMAT='YES'`, `EXTRA_PREC='YES'`. The sub-point of a
body is at latitude = Dec and longitude = RA − GAST.

Epochs (UT): 17 dates 871.7 days apart from 2000-01-01 00:00, each about
5.4 hours later in the day than the one before, plus the three mock-up times
from issue #17 (2026-12-06 05:50, 2026-12-17 05:50, 2026-12-24 01:40).
