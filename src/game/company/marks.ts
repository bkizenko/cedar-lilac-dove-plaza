/** The picture for each thing a company can learn, drawn in a box of 24. The same strokes stand on the carried standard and on the buttons. */
export const MARK_PATHS:Record<string,string>={
 drill:'M5 21 17 5M17 5l-4 1M17 5l0 4M19 21 7 5M7 5l4 1M7 5l0 4',
 shieldwall:'M12 2.5 20 6v6c0 5-4 8-8 9.5C8 20 4 17 4 12V6zM12 2.5v19M4.4 11h15.2',
 swift:'M4 5l7 7-7 7M12 5l7 7-7 7',
 volley:'M5 21V8M2 11l3-4 3 4M12 21V4M9 7l3-4 3 4M19 21V8M16 11l3-4 3 4',
 shock:'M13.5 2 5 13.5h6L9 22l10-12.5h-6.5z',
 sappers:'M4 21V8h4v3h3V8M15 11h1V8h4v13zM4 21h16M11 8l3 5-3 3 2 5',
 foragers:'M12 22V7M12 11c-4 0-6-2-6-5 4 0 6 2 6 5zM12 11c4 0 6-2 6-5-4 0-6 2-6 5zM12 17c-4 0-6-2-6-5 4 0 6 2 6 5zM12 17c4 0 6-2 6-5-4 0-6 2-6 5zM12 7V3',
 terror:'M12 2.5c-5 0-8.5 3.5-8.5 8 0 3 2 4 2.5 6.5H9V21h6v-4h3c.5-2.5 2.5-3.5 2.5-6.5 0-4.5-3.5-8-8.5-8zM8.5 10.5v1.5M15.5 10.5v1.5',
};
/** learned under older rules */
const OLD:Record<string,string>={forcedmarch:'swift',warcry:'shock',siegetrain:'sappers'};
export const markOf=(promotion:string):string|undefined=>MARK_PATHS[promotion]??MARK_PATHS[OLD[promotion]];
