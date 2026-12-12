import { renderMasterSurfaces } from './master-surfaces.mjs';
import { normalizeInkColor, PEN_WIDTH, renderInkStroke } from './ink.mjs';
import { pencilStroke, pencilFolds, pencilGrain, samplePath } from './pencil.mjs';
import { skirtSurface } from './skirt-geometry.mjs';

// Hand-drafted fashion croquis. Coordinates stay 360 × 500 so existing pen marks survive.
export const SKIRT_PATHS = Object.freeze({
  empire: 'M164 183 Q180 186 196 183 C206 206 218 270 228 313 C242 383 264 432 279 465 Q276 475 253 472 Q237 479 222 476 Q201 484 178 480 Q164 484 139 477 Q124 481 107 474 Q87 476 81 467 C103 419 118 377 132 313 C142 270 154 206 164 183 Z',
  aline: 'M164 183 Q179 186 196 183 C205 208 213 238 227 279 C248 339 275 413 309 458 C313 464 305 469 291 466 C279 464 275 476 261 474 C249 472 247 470 237 476 C224 483 215 477 204 477 C189 476 186 486 171 482 C158 477 156 478 144 481 C129 485 122 475 110 476 C95 477 93 472 84 473 C72 474 61 474 55 469 C49 466 44 469 39 463 C75 417 101 344 124 281 C140 237 154 204 164 183 Z',
  ball: 'M164 183 Q180 187 196 183 C221 195 244 218 261 253 C286 305 304 379 326 438 C330 448 337 458 338 463 C330 469 318 467 309 469 C297 473 291 480 277 476 C264 470 257 480 244 479 C229 476 223 487 209 483 C194 478 185 483 173 485 C157 488 150 477 137 479 C123 482 115 484 103 478 C91 473 84 479 74 474 C61 468 56 476 43 472 C34 468 26 471 21 464 C32 443 37 419 45 396 C62 343 77 287 98 248 C119 211 143 190 164 183 Z',
  mermaid: 'M164 183 Q180 186 196 183 C201 200 211 215 212 237 C214 266 202 298 201 324 C201 356 213 388 233 413 C249 433 265 448 282 455 C292 460 299 461 302 466 C298 471 286 470 277 473 C267 477 260 471 250 476 C239 484 228 477 217 479 C202 482 196 489 181 484 C170 478 164 479 154 483 C141 489 132 480 122 480 C107 479 104 477 95 480 C84 483 78 475 70 474 C57 474 51 477 45 470 C41 465 52 461 61 457 C83 448 105 423 124 396 C145 367 158 343 158 318 C158 289 147 266 148 239 C147 217 158 198 164 183 Z',
  trumpet: 'M164 183 Q180 186 196 183 C202 202 211 220 212 240 C213 262 207 282 209 299 C213 330 229 358 245 388 C263 421 286 447 308 461 C316 467 299 472 290 470 C277 468 273 480 259 476 C246 473 244 482 229 481 C216 477 208 487 193 483 C180 479 175 485 161 483 C146 481 139 477 129 481 C113 485 104 473 94 475 C79 478 74 472 63 473 C52 473 45 471 42 466 C63 452 84 425 104 393 C125 357 145 325 150 297 C153 276 147 260 148 239 C148 218 158 200 164 183 Z',
  slim: 'M164 183 Q180 186 196 183 C202 201 212 219 213 240 C213 263 207 291 208 321 C209 367 214 421 224 458 C225 463 232 467 232 472 C225 478 215 473 208 475 C199 478 192 483 181 479 C171 475 165 481 154 478 C145 475 139 479 130 475 C125 472 128 467 130 461 C141 416 145 365 146 321 C147 288 146 264 148 239 C148 217 158 200 164 183 Z',
});
function empireWaist(fill){
  const panel='M154 143 Q180 151 206 143 C207 174 211 209 218 263 Q180 315 142 263 C149 211 153 176 154 143Z';
  return p(panel,`fill="${fill}"`) + line('M154 143 Q180 151 206 143 L206 150 Q180 158 154 150Z M154 150 Q152 198 142 263 M206 150 Q208 198 218 263',.65,.8)
    + Array.from({length:9},(_,i)=>line(`M${156+6*i} 152 Q${156+6*i} 196 ${144+9*i} ${255+i%3*40}`,.48,.33)).join('');
}
function skirtShape(dress){
 if(dress.sketchVersion!==2)return SKIRT_PATHS[dress.line]||SKIRT_PATHS.aline;

 if(dress.line==='ball')return 'M164 183 Q180 187 196 183 C235 191 277 229 301 279 C325 330 334 407 340 451 C342 459 346 464 341 468 C330 475 319 469 308 476 C295 483 282 475 269 481 C255 487 243 479 230 485 C215 491 199 483 185 488 C169 493 156 482 143 486 C128 489 118 479 105 482 C89 485 80 474 68 478 C52 483 43 474 32 476 C19 478 12 471 16 463 C23 421 31 344 57 287 C80 234 124 193 164 183 Z';
 return SKIRT_PATHS[dress.line]||SKIRT_PATHS.aline;
}
function clothSurface(dress){return skirtSurface(volumePath(skirtShape(dress),dress));}
function fitSkirtPath(d,dress,reference='aline'){return dress.sketchVersion===2?clothSurface(dress).mapPath(d,SKIRT_PATHS[reference]||SKIRT_PATHS.aline):d;}
function skirtDensity(dress){return dress?.sketchVersion===2?Math.max(.35,Math.min(2.5,clothSurface(dress).area/skirtSurface(SKIRT_PATHS.aline).area)):1;}
function ornamentPoint(dress,region,x,y,u,padding=8){
 if(region==='bodice'||dress?.sketchVersion!==2)return {x,y};
 const surface=clothSurface(dress),v=Math.max(.01,Math.min(.98,(y-185)/300));
 const [l,r]=surface.bounds(v),inset=Math.min(.3,padding/Math.max(1,r-l));
 return surface.point(u*(1-inset),v);
}
export const TOP_PATHS = Object.freeze({
  straight: 'M150 119 C158 117 166 119 175 120 C187 121 201 119 209 117 C213 127 207 143 202 157 C198 168 196 176 196 183 Q181 187 164 183 C164 172 160 162 157 151 C153 141 147 127 150 119 Z',
  sweetheart: 'M150 121 C149 115 156 110 163 111 C171 111 175 119 180 120 C185 120 189 112 197 110 C205 108 211 114 210 121 C212 134 205 147 201 159 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 157 151 C152 139 149 130 150 121 Z',
  offshoulder: 'M150 121 C151 114 157 112 163 114 C171 116 175 121 180 123 C186 121 192 114 199 112 C205 111 209 114 210 120 C212 132 206 147 201 159 Q196 173 196 183 Q180 187 164 183 C164 171 161 160 157 150 C152 139 149 130 150 121 Z',
  square: 'M147 95 Q150 93 155 92 C154 101 155 111 156 118 Q156 121 159 121 C174 123 189 123 201 121 Q204 121 204 118 C204 109 204 100 205 92 Q210 93 213 95 C211 106 211 113 212 121 C211 135 205 149 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 162 158 151 C152 137 148 128 148 120 Q149 106 147 95 Z',
  vneck: 'M147 95 Q151 93 155 92 C161 103 168 114 174 125 C177 130 178 134 180 136 C183 132 185 125 188 120 C193 109 200 100 205 92 Q210 93 213 95 C212 104 211 114 212 121 C210 136 204 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 171 160 161 157 151 C152 136 148 129 148 120 Q149 106 147 95 Z',
  boat: 'M141 100 C150 100 158 104 169 105 C187 108 207 105 219 100 C219 108 216 115 213 123 C208 138 204 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 Q153 133 147 123 C143 114 141 106 141 100 Z',
  halter: 'M174 79 Q180 81 187 79 C187 89 192 99 199 107 C203 113 208 116 210 121 C211 134 205 149 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 C153 137 150 129 150 121 C154 113 160 109 165 100 Q174 87 174 79 Z',
  longsleeve: 'M147 95 C157 97 166 102 180 103 C194 103 203 98 213 95 C212 105 212 113 213 121 C210 137 205 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 162 158 151 C152 135 149 129 147 121 Q149 107 147 95 Z',
  scoop: 'M147 95 Q151 93 155 92 C155 101 155 112 160 121 C164 128 173 132 181 132 C191 132 200 127 203 117 C206 108 204 100 205 92 Q210 93 213 95 C212 105 212 114 213 121 C210 137 205 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 162 158 151 C152 136 148 129 147 121 Q149 108 147 95 Z',
  spaghetti: 'M150 120 C151 110 149 101 150 94 Q151 93 152 93 C151 101 153 108 153 116 C159 111 164 110 170 114 Q177 119 180 121 C187 119 190 112 198 112 Q203 111 207 115 C208 107 207 100 208 93 Q209 93 210 94 C209 102 211 110 210 120 C212 135 205 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 C152 137 149 128 150 120 Z',
  oneshoulder: 'M147 95 Q150 93 155 92 C163 99 169 107 182 112 C191 117 201 117 210 122 C212 137 205 149 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 Q152 136 149 121 C149 109 146 100 147 95 Z',
  capsleeve: 'M147 95 C155 101 164 108 178 110 C192 111 204 102 213 95 C213 105 212 112 214 121 C210 137 205 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 Q152 135 146 121 C148 111 147 102 147 95 Z',
  portrait: 'M150 120 C162 118 171 127 180 134 C189 130 198 119 210 119 C212 133 205 149 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 Q152 135 150 120 Z',
  illusion: 'M147 95 C158 98 167 103 181 103 C194 103 203 98 213 95 C213 106 212 113 214 121 C210 137 205 150 201 160 Q196 173 196 183 Q180 187 164 183 C164 172 161 161 158 151 Q152 135 146 121 C148 111 147 103 147 95 Z',
});
const folds = {
  aline: ['M165 189 C157 237 139 294 123 349 C108 401 97 447 84 473','M173 189 C169 254 159 301 158 351 C155 410 150 454 144 481','M187 190 C190 252 187 313 193 359 C198 402 200 450 204 477','M195 188 C209 244 227 311 240 361 Q257 424 261 474','M147 231 C128 307 84 414 55 469','M214 240 C233 313 264 412 291 466'],
  ball: ['M164 189 C142 233 122 286 107 341 C95 393 85 439 74 474','M170 190 C157 236 148 283 145 338 Q140 422 137 479','M181 190 C178 250 174 295 175 349 Q179 421 173 485','M190 189 C204 241 208 290 214 342 C219 393 231 441 244 479','M198 190 C227 236 246 286 261 339 Q280 418 309 469','M143 209 C105 261 65 388 43 472','M222 216 C257 275 297 399 326 461'],
  mermaid: ['M164 192 C151 237 167 276 170 314 C175 365 157 418 154 483','M195 191 C208 236 194 279 192 315 C188 363 199 430 217 479','M158 331 C153 381 120 440 95 480','M201 337 C207 395 239 453 250 476','M142 378 C128 418 94 453 70 474','M219 398 C237 434 261 462 277 473','M123 444 Q117 468 122 480','M179 361 Q173 419 181 484'],
  trumpet: ['M164 191 C152 234 168 267 164 301 C159 360 132 422 129 481','M195 190 C210 235 194 265 198 305 C203 367 221 425 229 481','M149 320 C138 369 100 438 94 475','M212 327 C229 377 259 434 290 470','M173 313 C176 370 164 429 161 483','M121 399 Q90 449 63 473','M230 390 Q249 437 259 476'],
  slim: ['M164 193 C150 240 161 286 158 326 C155 383 153 439 154 478','M195 192 C210 242 194 283 199 329 Q200 419 208 475','M179 309 Q174 397 181 479','M142 425 Q141 456 130 475','M214 437 Q215 461 224 470'],
};
// Satin drapes in curved bias folds; mikado retains the longer, pressed planes above.
const satinFolds = {
  aline: ['M165 190 C158 240 159 270 143 317 C123 377 116 431 110 476','M176 190 C185 244 169 294 174 344 C180 400 165 447 171 482','M194 190 C199 237 206 276 218 322 C235 378 227 435 237 476','M145 240 C133 310 91 429 84 473','M216 258 Q242 368 291 466'],
  ball: ['M166 190 C148 244 152 278 133 338 C114 399 109 453 103 478','M180 190 C188 252 170 296 178 349 Q187 430 173 485','M192 190 C203 235 199 282 218 335 C240 395 228 445 244 479','M148 208 C119 260 110 305 95 356 Q77 419 74 474','M207 204 C231 258 253 309 259 359 Q272 422 309 469'],
  mermaid: ['M166 191 C155 231 171 274 172 318 C174 363 153 413 154 483','M194 190 C207 238 189 280 192 324 C195 376 205 430 217 479','M157 335 C155 382 121 434 95 480','M201 344 C211 400 242 456 250 476','M137 397 Q112 451 70 474','M220 401 C245 448 259 465 277 473','M179 366 C174 420 181 445 181 484'],
  trumpet: ['M165 191 C156 238 171 264 164 307 C155 369 129 424 129 481','M195 190 C207 236 191 270 201 313 C214 370 215 439 229 481','M150 328 Q130 411 94 475','M213 338 Q249 422 290 470','M174 325 C180 386 156 444 161 483','M116 415 Q83 459 63 473'],
  slim: ['M164 191 C154 231 164 275 159 321 C153 386 157 439 154 478','M195 192 C210 235 191 285 199 332 Q208 427 208 475','M178 333 C173 399 187 448 181 479','M143 422 Q144 459 130 475','M214 436 Q214 462 224 470'],
};
const ink = '#55524f';
const p = (d, a = '') => `<path d="${d}" ${a}/>`;
const line = (d, width = .42, opacity = 1) => d.length > 28 && width >= .28 ? pencilStroke(d,width,opacity) : p(d, `fill="none" stroke="${ink}" stroke-width="${width}" opacity="${opacity}"`);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let counter = 0;
function numbers(count, seed = 435) {
  let n = seed;
  return Array.from({length: count}, () => { n = n * 16807 % 2147483647; return (n - 1) / 2147483646; });
}

function bridalHair(back, surfaceIds) {
  const fill = surfaceIds?`data-figure-tone="hair" fill="url(#${surfaceIds.hairTone})" stroke="#6d6863" stroke-width=".36"`:'fill="#f4f3f1" stroke="#6d6863" stroke-width=".36"';
  const strand = d => line(d,.29,.78);
  const texture = Array.from({length:22},(_,i)=>{
    const t=i/21;
    return back ? line(`M${171+t*16} ${23+Math.sin(t*Math.PI)*-2} C${160+t*33} ${29+t*3} ${164+t*34} 43 ${175+t*14} 55`,.17,i%3===0?.75:.45) :
      (line(`M${180-t*8} ${21+t*2} C${173-t*6} ${24+t*4} ${166-t*2} ${33+t*3} ${167+t*4} ${44-t*7}`,i%4===0?.28:.16,.65) + line(`M${181+t*6} ${21+t*2} C${188+t*5} ${25+t*2} ${194+t*4} ${35+t*2} ${193-t*2} ${46-t*5}`,i%4===0?.26:.15,.65));
  }).join('');
  if (back) return `<g>${p('M166 43 C162 29 168 20 178 19 C190 17 198 25 197 38 C196 48 190 57 182 59 C174 58 169 52 166 43 Z',fill)}
    ${p('M173 51 C169 51 167 57 170 61 C174 66 185 67 191 61 C195 56 190 51 184 52 C180 50 176 50 173 51 Z',fill)}
    ${strand('M179 21 C169 27 169 42 175 51 M177 23 C169 34 174 46 179 51 M181 21 C186 28 190 39 185 51 M184 22 C192 31 194 40 189 51 M172 25 C165 33 168 43 171 47 M188 24 C195 32 195 41 193 46 M172 56 C178 50 189 56 188 60 M171 60 C176 56 185 63 190 57 M174 63 Q180 65 185 61')}
    ${texture}${strand('M167 44 Q163 52 167 58 M194 47 Q198 52 194 58')}</g>`;
  return `<g>${p('M194 44 C199 43 203 47 202 51 C202 56 197 59 193 55 Q190 50 194 44 Z',fill)}
    ${strand('M195 46 C200 45 203 51 197 54 M193 48 C197 44 203 50 199 53 M194 52 Q197 57 200 51 M194 45 Q191 49 194 54')}
    ${p('M166 45 C162 37 165 25 172 21 C181 15 192 20 196 28 C199 35 197 44 193 49 C193 39 186 31 180 28 C175 32 170 38 166 45 Z',fill)}
    ${strand('M180 21 C174 25 168 34 167 41 M177 22 C170 26 166 34 166 38 M180 24 Q172 32 169 38 M183 21 C189 26 195 35 195 44 M181 24 C189 30 192 37 193 44 M185 23 C194 29 197 36 196 41')}
    ${texture}${strand('M165 39 C164 46 168 50 167 55 Q164 59 166 62 M196 40 C196 48 192 50 194 55 Q197 59 194 63 M166 49 Q169 56 168 59')}
  </g>`;
}

function figure(back, surfaceIds) {
  // Small blank head, a long neck and relaxed wrists; no anatomical muscle marks.
  const body = 'M175 63 C175 69 176 76 172 80 C167 85 157 88 148 92 C138 96 136 103 135 117 C133 148 132 176 127 202 C126 210 124 216 124 224 C124 230 126 234 128 238 L133 247 Q135 248 134 245 L130 236 L132 238 Q135 243 137 243 Q138 242 136 239 L132 231 C130 228 131 224 132 220 C139 198 145 166 147 141 L150 124 C153 139 157 151 161 163 Q164 174 164 183 L196 183 Q196 172 200 161 C204 148 207 137 210 124 C212 147 218 180 225 205 C227 214 229 221 228 228 L224 238 Q222 242 224 242 Q226 241 229 235 L230 234 L227 243 Q226 247 228 246 L233 237 C237 230 237 223 235 216 C230 186 228 157 226 126 C225 108 224 98 215 94 C205 89 194 87 190 81 C186 77 187 69 187 63 Z';
  return `<g fill="#fff" stroke-linecap="round" stroke-linejoin="round">
    ${p(body,surfaceIds?`data-figure-tone="body" fill="url(#${surfaceIds.figureTone})"`: '')}${pencilStroke(body,.48,.82)}
    ${p('M136 113 C135 150 132 185 127 210 Q124 226 130 234 L131 232 Q128 225 132 211 C138 181 139 149 140 118 Z M224 112 C225 147 229 190 234 215 Q238 228 230 239 L229 238 C234 226 230 216 228 206 C222 176 222 144 220 119 Z','fill="#d8b9ae" opacity=".06"')}
    ${p('M175 65 Q176 79 170 84 Q174 84 178 79 L179 68 Z M187 65 L185 70 Q184 81 192 87 L190 82 Z','fill="#d8b9ae" opacity=".07"')}
    ${back ? line('M181 98 Q180 118 181 136', .25, .22) : line('M159 96 Q168 95 173 99 M189 99 Q196 96 204 97', .25, .4)}
    ${p('M167 39 C166 27 172 21 181 21 C190 21 197 29 195 41 C195 50 188 63 181 66 C175 64 168 53 167 43 Z', surfaceIds?`data-figure-tone="face" fill="url(#${surfaceIds.figureTone})"`:'fill="#fff"')}
    ${pencilStroke('M167 39 C166 27 172 21 181 21 C190 21 197 29 195 41 C195 50 188 63 181 66 C175 64 168 53 167 43',.37,.62)}
    ${bridalHair(back,surfaceIds)}
    ${line('M176 71 Q176 80 172 83 M186 73 Q186 81 190 84', .25, .26)}
    ${line('M127 226 Q128 231 130 233 M233 225 Q233 230 231 233 M130 240 L132 244 M230 239 L229 243',.24,.45)}
  </g>`;
}
function sleevePaths(top) {
  if (top === 'offshoulder') return ['M151 115 Q142 109 135 116 L133 129 Q143 133 153 128 L158 121 Z','M209 115 Q218 109 226 116 L228 128 Q218 132 207 128 L202 121 Z'];
  if (top === 'longsleeve') return ['M147 94 Q136 96 135 118 C133 153 131 185 126 210 L132 213 Q143 177 147 141 L153 114 Z','M213 94 Q225 98 226 124 C228 157 230 187 235 211 L229 214 Q218 181 214 150 L207 115 Z'];
  if (top === 'capsleeve') return ['M147 94 C139 95 135 100 134 109 L132 122 Q138 128 147 126 L153 112 Z','M213 94 C221 96 225 102 226 111 L228 123 Q221 129 213 126 L207 112 Z'];
  if (top === 'portrait') return ['M151 111 Q142 107 135 114 L132 133 Q146 135 159 125 L157 116 Z','M209 111 Q218 108 226 115 L229 133 Q214 135 201 125 L203 116 Z'];
  return [];
}
function backTop(top, variant = 'natural') {
  const lower = 'Q211 137 201 160 Q196 173 196 183 Q180 187 164 183 Q164 171 159 158 Q152 138 150 119 Z';
  const strapless = ['straight','sweetheart','offshoulder','portrait'].includes(top);
  if (variant === 'illusionback') return TOP_PATHS.illusion;
  if (variant === 'vback') return (strapless ? 'M150 118 Q164 125 180 153 Q196 125 210 118 ' : 'M147 94 L155 92 Q162 121 180 153 Q198 121 205 92 L213 94 L210 119 ') + lower;
  if (variant === 'lowback' || (variant === 'natural' && ['scoop','spaghetti'].includes(top))) {
    if (top === 'spaghetti') return 'M150 94 L152 93 L153 120 C155 173 205 173 207 120 L208 93 L210 94 L210 119 ' + lower;
    if (top === 'oneshoulder') return 'M147 94 L155 92 L157 123 Q181 169 207 124 L210 122 ' + lower;
    return (strapless ? 'M150 118 C152 176 208 176 210 118 ' : 'M147 94 L155 92 L156 121 C157 176 203 176 204 121 L205 92 L213 94 L210 119 ') + lower;
  }
  if (top === 'oneshoulder') return 'M147 94 L155 92 Q183 113 210 122 ' + lower;
  if (['offshoulder','vneck','sweetheart','portrait'].includes(top)) return 'M150 118 Q164 126 180 151 Q197 125 210 118 ' + lower;
  if (top === 'halter') return 'M174 79 Q181 82 187 79 L190 85 Q193 108 210 119 Q208 140 201 160 Q196 173 196 183 Q180 187 164 183 Q164 172 159 159 Q152 141 150 119 Q168 108 172 85 Z';
  if (['boat','longsleeve','capsleeve','illusion'].includes(top)) return 'M147 95 Q180 111 213 95 L210 119 ' + lower;
  if (top === 'square') return 'M147 94 L155 92 L156 126 Q180 133 204 126 L205 92 L213 94 L210 119 ' + lower;
  return 'M150 118 Q180 130 210 118 ' + lower;
}
// Appliqué branches are drawn as curved stems, paired leaves and unequal petals.
function sprig(x, y, scale = 1, rotation = 0, depth = false) {
  const rose = (Math.round(Number(x) + Number(y)) % 3) === 0;
  return `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})" fill="none" stroke="${ink}" stroke-width=".43" stroke-linecap="round">
    ${p('M0 19 C-6 6 7 -5 0 -19 M-1 11 Q-13 7 -11 0 Q-3 1 -1 11 M1 3 Q11 0 10 -8 Q2 -6 1 3 M1 -8 Q-8 -11 -6 -18 Q0 -17 1 -8')}
    ${depth?p(rose ? 'M-8 -4 C-8 -10 -2 -12 2 -8 C8 -12 13 -7 11 -2 C17 2 12 8 8 8 C7 14 0 13 -3 10 C-9 13 -13 7 -10 3 C-15 0 -13 -5 -8 -4 Z' : 'M0 3 C-6 0 -8 -5 -4 -8 C-2 -11 2 -8 2 -5 C4 -11 10 -11 11 -5 C16 -4 16 2 10 4 C12 10 6 14 2 9 C-2 15 -9 10 -7 5 C-13 7 -15 -1 -10 -3 Q-4 -4 0 3 Z','data-petal-shadow="true" fill="#746b61" opacity=".13" stroke="none" transform="translate(.45 .65)"'):''}${p(rose ? 'M-8 -4 C-8 -10 -2 -12 2 -8 C8 -12 13 -7 11 -2 C17 2 12 8 8 8 C7 14 0 13 -3 10 C-9 13 -13 7 -10 3 C-15 0 -13 -5 -8 -4 Z' : 'M0 3 C-6 0 -8 -5 -4 -8 C-2 -11 2 -8 2 -5 C4 -11 10 -11 11 -5 C16 -4 16 2 10 4 C12 10 6 14 2 9 C-2 15 -9 10 -7 5 C-13 7 -15 -1 -10 -3 Q-4 -4 0 3 Z', depth?'data-petal-surface="true" fill="#fffdf9" fill-opacity=".96" stroke-opacity=".68"':'fill="#fff" fill-opacity=".4"')}
    ${rose ? p('M-8 -4 Q-3 -7 0 -3 Q5 -7 9 -2 Q12 3 6 5 Q5 11 -1 7 Q-8 8 -7 2 Q-12 0 -8 -4 M-6 -2 Q0 -5 4 -1 M6 -1 Q8 4 3 5 M-3 7 Q-5 2 -2 0','stroke-width=".32"') : ''}
    ${p('M-3 1 C-4 -3 3 -4 5 0 C7 3 2 6 -1 3 C-2 1 1 -1 2 1')}
    ${p('M-1 9 L-8 2 M1 1 L8 -6 M0 -9 L-5 -15 M-4 -7 L-1 -2 M4 -8 L3 -3 M11 -3 L7 0 M10 4 L5 3 M6 9 L4 5 M-3 10 L-1 5 M-8 5 L-3 3','stroke-width=".23" opacity=".7"')}
    ${p('M-10 -1 Q-7 -4 -3 -2 M3 -8 Q7 -9 9 -5 M11 0 Q13 2 9 3 M2 8 Q5 11 8 7','stroke-width=".75" opacity=".2"')}
  </g>`;
}
function lace(region, dense = false, amount = 1, placement = '', dress) {
  const top = region === 'bodice';
  if (top && !dense) return [[151,119,.38,-32],[165,118,.42,-20],[181,128,.32,12],[197,118,.42,35],[210,121,.32,50],[163,153,.36,-10],[196,151,.38,15],[180,175,.32,-40],[155,140,.4,-30],[204,138,.36,35],[174,151,.32,10],[187,165,.38,-12]].slice(0,Math.round(8*amount)).map(values => sprig(...values,dress?.sketchVersion===2)).join('');
  const n = Math.round((top ? (dense ? 26 : 10) : dense ? 64 : 22) * amount * (top?1:skirtDensity(dress)));
  const v = numbers(n * 4, dense ? (top ? 1123 : 1463) : (top ? 451 : 877));
  return Array.from({length:n}, (_, i) => {
    const y = placement === 'hem' ? 420 + v[i*4] * 51 : top ? 115 + v[i*4] * 69 : 203 + v[i*4] * 264;
    const spread = top ? 27 : 26 + (y - 185) * .47;
    const x = 180 + (v[i*4+1] * 2 - 1) * spread;
    const placed=ornamentPoint(dress,region,x,y,v[i*4+1]*2-1,12);
    return sprig(placed.x.toFixed(2), placed.y.toFixed(2), (dense ? (top ? .26 : .4) + v[i*4+2] * .23 : (top ? .36 : .44) + v[i*4+2] * .48).toFixed(2), Math.round(v[i*4+3] * 120 - 60),dress?.sketchVersion===2);
  }).join('');
}
function beading(region, pearls = false, amount = 1, placement = '', crystal = false, size = 'normal', dress) {
  const top = region === 'bodice';
  const count = Math.round((top ? 95 : 155) * amount * (top?1:skirtDensity(dress)));
  const v = numbers(count * 3, top ? 471 : 921);
  return Array.from({length:count}, (_,i) => {
    let y = placement === 'upper' ? 111 + v[i*3] * 27 : placement === 'hem' ? 420 + v[i*3] * 50 : top ? 111 + v[i*3] * 75 : 194 + v[i*3] * 276;
    const spread = top ? 32 : 24 + (y-185) * .48;
    let x = 180 + (v[i*3+1] * 2 - 1) * spread;
    ({x,y}=ornamentPoint(dress,region,x,y,v[i*3+1]*2-1,4));
    const factor={fine:.55,normal:1,large:1.9}[size]||1;
    const r = (pearls ? .65 + v[i*3+2] * .65 : .25 + v[i*3+2] * .6)*factor;
    if (crystal) return p(`M${x} ${y-1.8*factor} L${x+1.1*factor} ${y} L${x} ${y+1.8*factor} L${x-1.1*factor} ${y} Z`, 'fill="#fffefa" stroke="#82796c" stroke-width=".4"') + (i%7===0?line(`M${x-2.5} ${y} h5 M${x} ${y-2.8} v5.6`,.35,.6):'');
    return pearls ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#fffdfa" stroke="#686159" stroke-width=".38"/>` : i % 11 === 0 ? line(`M${x-1.5} ${y} h3 M${x} ${y-1.7} v3.4`, .45, .8) : `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.6}" transform="rotate(27 ${x} ${y})" fill="#5e5750" opacity=".65"/>`;
  }).join('');
}
function leafEmbroidery(region, amount, placement, dress) {
  const top = region === 'bodice';
  const count = Math.round((top ? 12 : 26) * amount * (top?1:skirtDensity(dress)));
  const v = numbers(count*3,top?1827:2389);
  return Array.from({length:count},(_,i)=>{
    let y = placement==='hem' ? 424+v[i*3]*46 : top ? 118+v[i*3]*63 : 212+v[i*3]*251;
    const spread = top ? 28 : 26+(y-185)*.46;
    let x = 180+(v[i*3+1]*2-1)*spread;
    ({x,y}=ornamentPoint(dress,region,x,y,v[i*3+1]*2-1,12));
    return `<g transform="translate(${x} ${y}) rotate(${v[i*3+2]*70-35}) scale(${top?.6:.85})" fill="none" stroke="${ink}" stroke-width=".45">${p('M0 17 Q-3 -1 2 -21 M0 10 C-14 5 -11 -5 0 4 M0 0 C14 -5 13 -14 2 -8 M2 -10 C-10 -13 -8 -22 3 -16 M0 10 L-6 0 M2 -7 L8 -12')}</g>`;
  }).join('');
}
function decorations(dress, ids) {
  if (!['beads','floral','pearls','leaf','crystal'].includes(dress.detail)) return '';
  const amount = {subtle:.5,normal:1,rich:1.6}[dress.density] || 1;
  const placement = dress.position || 'bodice';
  const regions = placement === 'all' ? ['bodice','skirt'] : [placement === 'upper' ? 'bodice' : placement === 'hem' ? 'skirt' : placement];
  return regions.map(region => {
    const art = dress.detail==='floral' ? laceStudy(region,dress,amount,placement,false) : dress.detail==='leaf' ? leafEmbroidery(region,amount,placement,dress) : beading(region,dress.detail==='pearls',amount,placement,dress.detail==='crystal',dress.beadSize,dress);
    const clipped = ['upper','hem'].includes(placement) ? `<g clip-path="url(#${ids[placement]})">${art}</g>` : art;
    return `<g clip-path="url(#${ids[region]})">${clipped}</g>`;
  }).join('');
}
function topTreatment(top, back, fill) {
  if (top === 'illusion' && !back) return p(TOP_PATHS.sweetheart,`fill="${fill}" stroke="${ink}" stroke-width=".5"`);
  if (top === 'offshoulder') return p(back ? 'M135 116 C149 111 164 125 180 137 C196 125 213 112 226 116 Q228 120 228 124 C214 121 199 132 184 143 Q180 146 177 143 C163 132 148 121 133 125 Q134 120 135 116 Z' : 'M135 116 C148 110 158 115 168 119 C174 121 178 125 182 124 C188 123 192 117 202 115 C213 112 220 112 226 116 Q228 120 228 125 C215 120 204 121 195 124 C187 127 184 131 180 130 C175 129 171 125 163 123 C152 120 143 122 133 126 Q134 120 135 116 Z',`fill="${fill}" stroke="${ink}" stroke-width=".46"`) + line(back ? 'M140 118 Q162 124 180 140 M186 136 Q204 122 221 119' : 'M138 119 C151 115 165 120 177 126 M188 124 C201 117 212 117 223 120',.27,.55);
  if (top !== 'portrait') return '';
  return p(back ? 'M135 114 C151 113 165 127 179 139 Q181 140 184 137 C199 124 211 115 226 114 Q229 122 229 130 C211 129 197 141 184 151 Q180 155 176 151 C163 141 148 130 132 130 Q133 121 135 114 Z' : 'M135 115 C148 109 162 119 172 126 C176 129 180 134 183 132 C195 123 212 109 226 115 Q229 123 229 131 C215 126 203 131 193 137 C186 142 181 146 177 143 C166 135 150 125 132 131 Q133 122 135 115 Z',`fill="${fill}" stroke="${ink}" stroke-width=".48"`) + line(back ? 'M140 119 C158 120 166 133 179 144 M185 142 Q206 122 223 119' : 'M138 120 C152 115 168 128 178 136 M188 133 C201 122 212 119 223 121',.28,.45);
}
function bodiceContours(top) {
  let out = line('M160 127 C157 140 168 150 170 162 Q172 173 171 181 M200 126 C204 140 193 153 192 165 Q190 176 190 181',.3,.42);
  if (['straight','sweetheart','spaghetti','illusion'].includes(top)) out += line('M153 125 C160 132 170 134 177 130 M185 131 C193 135 203 130 208 124',.25,.3);
  if (top === 'oneshoulder') out += line('M154 104 C167 119 189 122 207 125 M159 112 Q178 126 197 128',.3,.45);
  return out;
}
// Remove only pencil hatching, never outlines, ornaments or user ink.
const finishCache = new Map();
function clothFinish(art,dress) {
  if(dress.sketchVersion!==2)return art;
  if(finishCache.has(art))return finishCache.get(art);
  const smooth=art.replace(/<path\b[^>]*data-pencil="tooth"[^>]*\/>/g,'').replace(/<path\b[^>]*stroke-width="(?:\.14|\.12)"[^>]*\/>/g,'');
  if(finishCache.size>=16)finishCache.delete(finishCache.keys().next().value);
  finishCache.set(art,smooth);return smooth;
}
function bodiceShading(dress) {
  const paths = dress.fabric === 'satin' ? [
    'M153 119 C159 133 158 149 166 177 Q168 182 170 185',
    'M206 118 C207 135 199 150 195 166 Q193 179 194 185',
    'M159 126 C171 134 180 133 188 128',
  ] : [
    'M154 119 C154 140 163 156 167 181',
    'M205 118 C207 139 195 156 193 181',
    'M161 133 C164 149 172 168 172 184',
    'M200 132 C200 151 188 168 190 184',
  ];
  return clothFinish(pencilFolds(paths,dress.fabric,true,.42) + pencilGrain('bodice'),dress) + (dress.sheen==='glossy'?p('M167 122 C170 143 176 163 175 183 L180 184 C177 158 174 138 174 121 Z','fill="white" opacity=".86"'):'');
}
const volumeCache = new Map();
function volumePath(d,dress) {
  if (!dress.volume || dress.volume==='normal') return d;
  const factor=dress.volume==='soft' ? .9 : dress.line==='ball'||(dress.line==='aline'&&dress.sketchVersion===2) ? 1.025 : 1.13;
  const key=d+factor;
  if(volumeCache.has(key)) return volumeCache.get(key);
  const art=samplePath(d).map(points=>points.map((p,i)=>`${i?'L':'M'}${(180+(p.x-180)*(1+(factor-1)*Math.max(0,Math.min(1,(p.y-183)/150)))).toFixed(2)} ${p.y.toFixed(2)}`).join(' ')+(points.closed?' Z':'')).join(' ');
  if(volumeCache.size>160)volumeCache.clear();
  volumeCache.set(key,art);return art;
}
function sheenStudy(dress) {
  if (!dress.sheen || dress.sheen==='auto') return '';
  const paths=clothFolds(dress);
  const glossy=dress.sheen==='glossy', matte=dress.sheen==='matte';
  return `<g data-sheen="${dress.sheen}">${paths.slice(0,4).map((d,i)=>p(d,`fill="none" stroke="${matte?'#fff':i%2?'#fff':'#6e6b67'}" stroke-width="${matte?10:glossy?12:5}" opacity="${matte?.38:glossy?.34:.15}"`)).join('')}${!matte?paths.slice(0,4).map(d=>p(d,'fill="none" stroke="white" stroke-width="3.2" opacity=".9" transform="translate(3 0)"')).join(''):''}</g>`;
}
function clothFolds(dress){
 const source=dress.line==='empire'?'aline':dress.line;
 return ((dress.fabric==='satin'?satinFolds:folds)[source]||folds.aline).map(d=>dress.sketchVersion===2?fitSkirtPath(d,dress,source):volumePath(d,dress));
}
function connectedLace(region,dress){
 const top=region==='bodice',rows=top?5:6,count=top?4:5;let out='';
 for(let k=0;k<count;k++){const points=[];for(let j=0;j<=rows;j++){const y=top?120+j*10+Math.sin(k*1.7+j)*2:204+j*39+Math.sin(k*1.7+j*.6)*12+k*2;const u=-.78+k*1.56/(count-1)+Math.sin(j*.9+k)*.07;const x=top?180+u*28:180+u*(28+(y-185)*.47);const q=ornamentPoint(dress,region,x,y,u,12);points.push(q)}
 const d=`M${points[0].x} ${points[0].y} `+points.slice(1).map((q,i)=>{const a=points[i];return `Q${a.x+Math.sin(i+k)*2} ${(a.y+q.y)/2} ${q.x} ${q.y}`}).join(' ');out+=`<path d="${d}" fill="none" stroke="#9b9fa3" stroke-width=".7" opacity=".55"/><path d="${d}" fill="none" stroke="white" stroke-width=".34"/>`;
 points.slice(1).forEach((q,j)=>{const factor=top?.48:.8,angle=j%2?28:-25;out+=`<g transform="translate(${q.x} ${q.y}) rotate(${angle}) scale(${factor})" fill="white" fill-opacity=".65" stroke="#9b9fa3" stroke-width=".45"><path d="M0 0 C-9 -1 -11 -7 -8 -10 C-2 -9 0 -4 0 0 M0 0 C7 -8 12 -7 12 -3 C8 2 3 3 0 0"/><path d="M0 0 L-6 -7 M0 0 L9 -4" fill="none" stroke-width=".22"/></g>`});}
 return `<g data-lace-style="connected-leaf">${out}</g>`;
}
function plainLace(region){const id=`laceMesh${counter}-${region}`;return `<defs><pattern id="${id}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0L4 4M4 0L0 4" fill="none" stroke="#92989e" stroke-width=".15"/></pattern></defs><rect data-lace-style="unpatterned" x="20" y="90" width="320" height="400" fill="url(#${id})" opacity=".24"/>`;}
function laceStudy(region,dress,amount=1,placement='',dense=true) {
  const part=dress[region==='bodice'?'bodicePattern':'skirtPattern'];
  if(part==='none')return '';
  dress={...dress,lacePattern:({small:'floral',large:'largeflower',leaf:'leaf'})[part]||dress.lacePattern};
  if(!dress.lacePattern||dress.lacePattern==='plain')return plainLace(region);
  if(dress.lacePattern==='connected')return connectedLace(region,dress);
  if(dress.lacePattern==='leaf') return leafEmbroidery(region,amount*(dense?1.8:1),placement,dress);
  if(dress.lacePattern!=='largeflower') return lace(region,dense,amount,placement,dress);
  // Enlarge each appliqué around its own anchor, rather than shifting its location.
  return lace(region,dense,amount*.6,placement,dress).replace(/scale\(([\d.]+)\)/g,(_,v)=>`scale(${(Number(v)*1.7).toFixed(2)})`);
}
function fabricLines(dress, ids) {
  if(dress._masterCloth)return `<g data-master-layer="embroidery">${dress.fabric==='lace'?`<g clip-path="url(#${ids.skirt})" opacity=".8">${laceStudy('skirt',dress)}</g><g clip-path="url(#${ids.bodice})" opacity=".85">${laceStudy('bodice',dress)}</g>`:''}</g>`;
  const fs=clothFolds(dress);
  const fitted = ['mermaid','trumpet','slim'].includes(dress.line);
  let skirt = clothFinish(pencilGrain() + pencilFolds(dress.fabric==='satin'?fs.slice(0,fitted?3:4):fs,dress.fabric,fitted,dress.fabric==='satin'?.16:1),dress);
  if (dress.fabric === 'mikado' && !fitted) skirt += pencilStroke(fitSkirtPath('M164 186 L160 207 M171 187 L170 207 M189 187 L191 211 M196 186 L201 207',dress),.47,.72);
  if (dress.fabric === 'satin' && fitted && dress.hipDrape===true) skirt += clothFinish(pencilFolds([
    'M159 210 C174 220 192 217 207 229',
    'M152 229 C172 239 192 237 209 241',
    'M153 244 C174 253 192 250 208 248',
  ].map(d=>fitSkirtPath(d,dress,dress.line)),'satin',true,.27),dress);
  if (dress.fabric === 'tulle') {
    for (let i=0;i<23;i++) {
      const x = 40 + i*12.6;
      skirt += line(fitSkirtPath(`M${165+i*1.3} 190 Q${168+(x-180)*.42} 310 ${x} ${474 + Math.sin(i)*5}`,dress), .2, .3);
    }
  }
  if (dress.fabric === 'organza') skirt += p(fitSkirtPath('M163 192 C141 267 89 394 55 466 Q127 442 172 300 Q190 241 196 188 M196 193 Q239 321 299 466 Q235 431 201 301',dress), 'fill="#fff" fill-opacity=".25" stroke="#77716b" stroke-opacity=".48" stroke-width=".3"');
  let out = `<g clip-path="url(#${ids.skirt})">${skirt}${sheenStudy(dress)}</g><g clip-path="url(#${ids.bodice})">${bodiceShading(dress)}</g>`;
  if (dress.fabric === 'lace') out += `<g clip-path="url(#${ids.skirt})" opacity=".8">${laceStudy('skirt',dress)}</g><g clip-path="url(#${ids.bodice})" opacity=".85">${laceStudy('bodice',dress)}</g>`;
  return out;
}
function hemDrapery(dress) {
  const paths = {
    aline: ['M46 458 Q51 464 55 469 M73 465 Q78 470 84 473 M112 467 Q122 469 126 478 M142 461 Q142 474 144 481 M202 461 Q203 472 204 477 M250 462 Q252 470 261 474 M291 450 Q296 460 291 466'],
    ball: ['M28 457 Q34 464 43 472 M68 461 Q69 470 74 474 M100 465 Q103 475 103 478 M137 457 Q134 470 137 479 M173 465 Q170 479 173 485 M233 464 Q234 475 244 479 M270 462 Q273 473 277 476 M310 452 Q313 463 309 469'],
    mermaid: ['M57 459 Q62 463 70 464 Q80 466 95 480 M92 458 C93 466 100 470 105 469 Q115 471 122 480 M155 461 Q151 474 154 483 M181 467 Q176 477 181 484 M211 456 Q210 470 217 479 M250 458 Q256 467 266 470 M278 455 Q275 463 277 473 M63 466 Q53 466 49 469'],
    trumpet: ['M52 461 Q59 465 63 473 M85 456 Q87 468 94 475 M127 459 Q123 473 129 481 M161 465 Q157 477 161 483 M229 462 Q225 476 229 481 M252 457 Q253 468 259 476 M290 454 Q285 464 290 470'],
    slim: ['M133 461 Q134 469 130 475 M154 459 Q150 469 154 478 M181 461 Q176 474 181 479 M208 461 Q208 471 208 475 M222 459 Q218 466 224 470'],
  };
  const creases = (paths[dress.line]||paths.aline).flatMap(d=>d.split(/(?=M)/).filter(Boolean)).map(d=>dress.sketchVersion===2?fitSkirtPath(d,dress,dress.line):volumePath(d,dress));
  return `<g data-drapery="hem">${dress._masterCloth?'':clothFinish(pencilFolds(creases,'tulle',true,.42),dress)}${creases.map(d=>line(d,.3,.55)).join('')}</g>`;
}
function surfaceDraping(dress,ids){
 if(!dress.overskirt||dress.overskirt==='none')return '';
 const surface=clothSurface(dress),map=d=>surface.mapPath(d);
 const fill={white:'#ffffff',ivory:'#fdfbf7',blush:'#fcf4f1'}[dress.color]||'#ffffff';
 const crease=(d,width=.3,opacity=.6)=>line(map(d),width,opacity);
 const layer=(d,index,folds='')=>{
  const shape=map(d),id=`${ids.skirt}-overlay-${index}`;
  return `<defs><clipPath id="${id}">${p(shape)}</clipPath></defs>${p(shape,`fill="${fill}" fill-opacity=".94"`)}<g clip-path="url(#${id})">${fabricLines(dress,ids)}</g>${p(shape,'fill="none" stroke="#77716a" stroke-width=".48"')}${folds?crease(folds):''}`;
 };
 let art='';
 if(dress.overskirt==='swag')art=layer('M0 185 C2 230 -5 306 -4 350 C70 373 210 310 275 261 C338 216 355 201 360 185 Z',0,
  'M14 194 C85 234 74 311 10 346 M79 191 C180 237 161 298 66 343 M323 192 C345 238 205 311 114 332');
 if(dress.overskirt==='petals'){
  art=layer('M0 185 C-4 265 -4 405 0 485 C95 485 166 355 175 304 Q180 230 180 185 Z',0,
   'M12 195 C50 302 42 425 12 472 M112 195 Q180 286 99 414');
  art+=layer('M360 185 C364 265 364 405 360 485 C265 485 194 355 185 304 Q180 230 180 185 Z',1,
   'M348 195 C310 302 318 425 348 472 M248 195 Q180 286 261 414');
 }
 if(dress.overskirt==='tiers'||dress.overskirt==='ruffles'){
  const heights=dress.overskirt==='tiers'?[350]:[412,337,267];
  art=heights.map((y,index)=>{
   const hem=`M0 ${y} `+Array.from({length:12},(_,i)=>`C${i*30+8} ${y+5} ${i*30+18} ${y-5} ${i*30+30} ${y}`).join(' ');
   const creases=Array.from({length:11},(_,i)=>{
    const x=18+i*32;return `M${x+5} ${Math.max(190,y-60)} Q${x-4} ${y-25} ${x} ${y+1}`;
   }).join(' ');
   return layer(hem+' L360 185 H0 Z',index,creases);
  }).join('');
 }
 if(dress.overskirt==='pleats')art=Array.from({length:11},(_,i)=>{
  const x=16+i*32;
  return p(map(`M${x} 188 Q${x-6} 330 ${x} 484 L${x+6} 484 Q${x+5} 330 ${x+3} 188 Z`),'fill="#8c8377" opacity=".055"')+
   crease(`M${x} 188 Q${x-6} 330 ${x} 484`,.35,.6);
 }).join('');
 return `<g clip-path="url(#${ids.skirt})" data-overskirt="${dress.overskirt}" data-skirt-surface="true">${art}</g>`;
}
function draping(dress, ids) {
  let out = '';
  if (dress.detail === 'drape'||dress.bodiceDrape===true) out += `<g clip-path="url(#${ids.bodice})">${p('M148 125 C164 140 191 138 212 126 C193 143 169 146 153 136 Z','fill="#a59a8b" opacity=".055"')}${['M150 123 C166 137 194 137 211 125','M152 131 C167 144 192 141 210 131','M155 142 C173 156 191 147 205 141','M160 157 Q179 166 199 153','M164 175 Q181 175 197 164'].map((d,i)=>line(d,.32,i>2?.45:.72)).join('')}</g>`;
  if(dress.sketchVersion===2)return out+surfaceDraping(dress,ids);
  if (dress.overskirt === 'swag') out += `<g clip-path="url(#${ids.skirt})">${p('M164 185 C159 233 130 277 91 308 C112 321 146 301 169 280 C210 245 216 215 196 185 Z','fill="#fffdfa" stroke="#77716a" stroke-width=".5"')}${line('M165 192 C168 235 136 282 103 307 M172 193 C186 228 158 274 130 292 M192 192 C215 226 186 264 155 294',.3,.6)}</g>`;
  if (dress.overskirt === 'tiers') out += `<g clip-path="url(#${ids.skirt})">${p('M164 185 Q180 188 196 185 C216 220 241 284 267 345 C256 352 244 345 234 350 C220 358 209 347 197 354 C184 362 171 350 159 356 C146 361 134 349 121 353 C109 357 101 352 91 346 C118 287 145 222 164 185 Z','fill="#fffdfa" fill-opacity=".9" stroke="#7a7168" stroke-width=".48"')}${line('M165 193 C152 250 135 303 121 353 M177 194 Q169 271 159 356 M191 193 C201 247 218 299 234 350 M119 336 Q117 347 121 353 M197 338 Q193 350 197 354 M253 331 Q253 345 261 347',.3,.45)}</g>`;
  if (dress.overskirt === 'pleats') out += `<g clip-path="url(#${ids.skirt})">${Array.from({length:11},(_,i)=>{
    const x = 38+i*28;
    return p(`M${164+i*3.2} 187 Q${160+(x-160)*.52} 326 ${x} 481 L${x+5} 481 Q${165+(x-160)*.52} 326 ${166+i*3.2} 187 Z`,'fill="#8c8377" opacity=".055"')+line(`M${164+i*3.2} 187 Q${160+(x-160)*.52} 326 ${x} 481`,.35,.6);
  }).join('')}</g>`;
  if (dress.overskirt === 'petals') out += `<g clip-path="url(#${ids.skirt})">${p('M164 185 C142 245 74 368 30 460 C66 471 131 422 172 302 Q185 232 196 185 Z','fill="#fffdfa" fill-opacity=".85" stroke="#7a7168" stroke-width=".5"')}${p('M196 185 C220 246 285 372 330 460 C292 470 230 419 188 302 Q177 231 164 185 Z','fill="#fffdfa" fill-opacity=".75" stroke="#7a7168" stroke-width=".5"')}${line('M166 195 Q135 336 67 435 M194 195 Q226 336 294 435',.3,.5)}</g>`;
  if (dress.overskirt === 'ruffles') {
    const layers = [
      {y:410,d:'M15 180 H345 V412 C326 418 316 407 303 416 C288 425 273 413 260 420 C247 428 230 417 215 425 C199 433 185 418 171 425 C156 432 142 417 127 422 C110 428 96 412 81 420 C64 426 51 414 36 418 L15 413 Z'},
      {y:337,d:'M15 180 H345 V337 C324 344 308 336 293 342 C277 349 266 339 249 345 C234 352 224 340 210 347 C192 356 178 340 164 347 C149 354 134 339 121 344 C104 350 91 339 78 342 C57 347 38 337 15 341 Z'},
      {y:267,d:'M15 180 H345 V268 C320 275 302 266 281 271 C263 278 245 265 230 274 C211 282 196 269 181 276 C166 282 152 267 136 273 C120 279 103 268 89 272 C61 277 40 266 15 269 Z'},
    ];
    out += `<g clip-path="url(#${ids.skirt})">${layers.map(({y,d})=>p(d,'fill="#fffdfa" fill-opacity=".92" stroke="#93897c" stroke-width=".43"') + Array.from({length:15},(_,i)=>{
      const x=37+i*20;
      const bend=(i%3-1)*6;
      return line(`M${x+bend+6} ${y-55-i%3*4} C${x+2} ${y-31} ${x-3} ${y-12} ${x} ${y+5}`, .25, .35) + (i%3===0?p(`M${x} ${y-5} Q${x-3} ${y+2} ${x+3} ${y+6} L${x+6} ${y+3} Z`,'fill="#a39a8b" opacity=".07"'):'');
    }).join('')).join('')}</g>`;
  }
  return out;
}
function bow(back) {
  const y = 184;
  return `<g transform="translate(180 ${y}) scale(.8)" stroke="${ink}" stroke-width=".5" fill="#fffdfa">${p('M0 0 C-12 -16 -26 -17 -24 -4 C-27 9 -13 11 0 2 C11 10 25 9 25 -4 C27 -18 13 -16 0 0 Z')}${p('M-4 4 Q-12 28 -18 43 L-6 38 L0 45 Q7 20 4 4')}${p('M3 4 Q11 24 19 31 L10 31 L9 39 Q0 22 -2 5')}${line('M-19 -5 L-4 0 M6 0 L20 -7',.3,.6)}<ellipse rx="3" ry="4"/></g>`;
}
function veil(dress, back, foreground = false, ids) {
  if (!dress.veil || dress.veil === 'none') return '';
  const y = {short:154,fingertip:287,cathedral:485}[dress.veil] || 287;
  const w = dress.veil === 'cathedral' ? 169 : dress.veil === 'short' ? 68 : 115;
  const d = `M170 29 Q180 21 192 29 C${198+w*.15} 87 ${180+w*.72} ${y*.72} ${180+w} ${y-10} C${180+w+5} ${y-3} ${180+w*.81} ${y+2} ${180+w*.69} ${y} Q${180+w*.4} ${y+11} ${180+w*.16} ${y+4} Q180 ${y-1} ${180-w*.25} ${y+5} Q${180-w*.5} ${y+10} ${180-w*.65} ${y+1} Q${180-w*.91} ${y+5} ${180-w} ${y-10} C${180-w*.73} ${y*.69} ${164-w*.12} 89 170 29 Z`;
  if (foreground) return dress.veil === 'cathedral' ? `<g opacity=".25">${line(d,.35)}${line(`M172 35 C163 152 79 391 36 471 M190 35 C200 171 281 410 329 473`,.28)}</g>` : '';
  return p(d, `${dress.sketchVersion===2&&ids?`data-veil-surface="true" fill="url(#${ids.veilDepth})" fill-opacity="${back?.7:.55}"`:`fill="#f1efeb" fill-opacity="${back?.1:.05}"`} stroke="#a49a90" stroke-width=".35" stroke-opacity=".5"`);
}
function trainPath(dress, back) {
  if (!back || dress.train === 'none') return '';
  const long = dress.train === 'long';
  return p(long ? 'M160 252 C135 325 71 407 20 452 C14 458 8 459 12 464 C16 471 34 469 39 476 C47 485 61 479 75 483 C91 490 109 484 125 488 C143 493 156 486 174 491 C194 497 208 485 224 488 C244 493 258 485 278 486 C294 488 311 479 326 481 C337 481 351 475 349 469 C345 463 334 462 329 455 C277 412 228 320 200 252 Z' : 'M160 323 C146 374 92 421 43 458 C32 466 36 470 48 474 C58 477 72 472 83 480 C96 489 112 480 128 484 C148 489 165 483 182 489 C199 494 215 483 233 485 C250 489 264 480 281 483 C297 484 324 473 317 466 C312 459 305 459 299 453 C252 413 215 370 200 323 Z', `fill="${{white:'#ffffff',ivory:'#fdfbf7',blush:'#fcf4f1'}[dress.color]||'#ffffff'}" stroke="#99918a" stroke-width=".4"`) + line(long ? 'M151 332 C125 404 79 455 39 476 M208 345 Q248 428 326 481 M138 413 Q125 460 125 488 M239 434 Q251 473 278 486' : 'M146 387 Q117 446 83 480 M217 391 Q248 452 281 483',.27,.35);
}
function trainSurface(dress,back,href,key) {
  const original=trainPath(dress,back);
  if(!back||dress.train!=='normal'||!href?.startsWith('data:image/png;base64,'))return original;
  const shape=original.match(/<path d="([^"]+)"/)[1];
  return `<defs><clipPath id="${key}-train-surface">${p(shape)}</clipPath></defs><g data-train-surface="true" clip-path="url(#${key}-train-surface)" filter="url(#${key}-neutral-white)">${p(shape,'fill="#ffffff"')}<image href="${href}" x="0" y="0" width="360" height="500" preserveAspectRatio="none"/></g>${original.replace(/fill="[^"]+"/,'fill="none"')}`;
}
function partPatterns(dress,ids){
 return ['bodice','skirt'].map(region=>{
 const pattern=dress[region==='bodice'?'bodicePattern':'skirtPattern'];
 const covered=dress.fabric==='lace'||(dress.detail==='floral'&&(dress.position==='all'||dress.position===region));
 if(!pattern||['inherit','none'].includes(pattern)||covered)return '';
 return `<g clip-path="url(#${ids[region]})" data-part-pattern="${region}">${laceStudy(region,dress,1,'',true)}</g>`;
 }).join('');
}
// Tone only: all contour/fold paths and annotation coordinates remain unchanged.
// No network, raster asset, or new recorded property is required.
function depthDefinitions(ids) {
  return `<linearGradient id="${ids.figureTone}"><stop offset="0" stop-color="#f7ebe5"/><stop offset=".24" stop-color="#fff9f6"/><stop offset=".55" stop-color="#ffffff"/><stop offset="1" stop-color="#f8ede7"/></linearGradient><linearGradient id="${ids.hairTone}"><stop offset="0" stop-color="#cfc6bd"/><stop offset=".35" stop-color="#f2ede7"/><stop offset=".6" stop-color="#faf7f3"/><stop offset="1" stop-color="#d6cdc4"/></linearGradient><linearGradient id="${ids.veilDepth}"><stop offset="0" stop-color="#a7a29b" stop-opacity=".15"/><stop offset=".18" stop-color="#eceae5" stop-opacity=".03"/><stop offset=".48" stop-color="#fff" stop-opacity=".01"/><stop offset=".83" stop-color="#eceae5" stop-opacity=".04"/><stop offset="1" stop-color="#a7a29b" stop-opacity=".17"/></linearGradient><linearGradient id="${ids.depth}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#73777b" stop-opacity=".22"/><stop offset=".2" stop-color="#a5a9ad" stop-opacity=".05"/><stop offset=".43" stop-color="#fff" stop-opacity=".8"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#73777b" stop-opacity=".19"/></linearGradient>
  <linearGradient id="${ids.foldShade}"><stop offset="0" stop-color="#73777b" stop-opacity="0"/><stop offset=".43" stop-color="#73777b" stop-opacity=".08"/><stop offset=".61" stop-color="#73777b" stop-opacity=".216"/><stop offset="1" stop-color="#73777b" stop-opacity="0"/></linearGradient>
  <linearGradient id="${ids.foldFade}" x1="0" y1="185" x2="0" y2="485" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="white" stop-opacity=".55"/><stop offset=".25" stop-color="white"/><stop offset=".65" stop-color="white" stop-opacity=".8"/><stop offset="1" stop-color="white" stop-opacity=".55"/></linearGradient><mask id="${ids.foldMask}" maskUnits="userSpaceOnUse" x="0" y="180" width="360" height="320"><rect x="0" y="180" width="360" height="320" fill="url(#${ids.foldFade})"/></mask>
  <linearGradient id="${ids.foldLight}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
}
function ribbonAlongFold(path, width, shift=0) {
  const points=samplePath(path)[0];
  if(!points?.length)return '';
  const edge=(sign)=>points.map((q,i)=>{
    // Narrow at the waist, opening gradually along the already fitted fold.
    const t=i/Math.max(1,points.length-1),w=width*(.16+.84*Math.sin(t*Math.PI/2));
    return {x:q.x+shift*w+sign*w,y:q.y};
  });
  const vertices=[...edge(-1),...edge(1).reverse()];
  return vertices.map((q,i)=>`${i?'L':'M'}${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join(' ')+' Z';
}
function garmentDepth(dress, ids, skirt, top) {
  const strength={mikado:.86,satin:1,lace:.6,tulle:.3,organza:.42}[dress.fabric]??.65;
  const glossy=dress.sheen==='glossy'?1.12:dress.sheen==='matte'?.72:1;
  const fitted=['slim','mermaid','trumpet'].includes(dress.line);
  const width=dress.fabric==='satin'?(fitted?11:23):(fitted?7:12);
  const ribbons=(dress.fabric==='satin'?clothFolds(dress).slice(0,fitted?3:4):clothFolds(dress)).map((d,i)=>
    p(ribbonAlongFold(d,width*(i%2?.8:1)),`fill="url(#${ids.foldShade})" mask="url(#${ids.foldMask})"`)+
    p(ribbonAlongFold(d,width*.65,-1.35),`fill="url(#${ids.foldLight})" mask="url(#${ids.foldMask})" opacity="${dress.fabric==='satin'?.8:.35}"`)
  ).join('');
  const sheer=(!dress.back&&dress.top==='illusion')||(dress.back&&dress.backline==='illusionback');
  return `<g data-surface-depth="true" opacity="${(strength*glossy).toFixed(3)}" pointer-events="none">
    <g clip-path="url(#${ids.skirt})">${p(skirt,`fill="url(#${ids.depth})"`)}${ribbons}</g>
    <g clip-path="url(#${ids.bodice})" opacity="${sheer?.22:.8}">${p(top,`fill="url(#${ids.depth})"`)}${p('M164 181 Q180 185 196 181 L196 185 Q180 189 164 185 Z','fill="#756b61" opacity=".12"')}</g>
  </g>`;
}
export function renderAnnotations(strokes,side){return (strokes||[]).filter(s=>(s.side||'front')===side).map(renderInkStroke).join('');}
// Camera framing only: keep the original 360 × 500 drawing coordinates intact.
export function sketchViewport(framing='figure') {return framing==='dress'?[0,72,360,424]:[0,0,360,500];}
export function renderDressSVG(dress = {}, {className='',annotatable=false,ariaLabel='드레스 스케치',side='front',framing='figure',surfaceStyle='classic',rasterClothHref='',rasterBodiceHref='',rasterMaterialHrefs={},rasterVariantHrefs={},allowUnreviewedVariants=false,rasterTrainHref='',rasterTopHrefs={},allowReusedBodices=false} = {}) {
  const back = side === 'back';
  const key = `sk${++counter}`;
  const ids = {skirt:`${key}-skirt`,bodice:`${key}-bodice`,sleeves:`${key}-sleeves`,upper:`${key}-upper`,hem:`${key}-hem`,graphite:`${key}-graphite`,depth:`${key}-depth`,foldShade:`${key}-fold-shade`,foldLight:`${key}-fold-light`,veilDepth:`${key}-veil-depth`,foldFade:`${key}-fold-fade`,foldMask:`${key}-fold-mask`,figureTone:`${key}-figure-tone`,hairTone:`${key}-hair-tone`};
  const selected = Object.hasOwn(SKIRT_PATHS,dress.line||'');
  const skirt = volumePath(skirtShape(dress),dress);
  const top = back ? backTop(dress.top,dress.backline) : TOP_PATHS[dress.top] || TOP_PATHS.straight;
  const fill = {white:'#ffffff',ivory:'#fdfbf7',blush:'#fcf4f1'}[dress.color] || '#ffffff';
  const masterEnabled=surfaceStyle==='master'&&(!dress.sheen||dress.sheen==='auto')&&dress.sketchVersion===2&&['mikado','satin','lace'].includes(dress.fabric)&&(!dress.overskirt||dress.overskirt==='none')&&(!dress.liningFabric||dress.liningFabric==='none');
  rasterClothHref=rasterVariantHrefs[`${dress.line}:${back?'back':'front'}:${dress.fabric}`]||(!back&&dress.line==='aline'?(rasterMaterialHrefs[dress.fabric]||(dress.fabric==='satin'?rasterClothHref:'')):'');
  const squareHref=rasterTopHrefs['square:satin']||'';
  const customTopAllowed=!back&&(dress.line==='aline'||(dress.line==='mermaid'&&allowReusedBodices&&allowUnreviewedVariants))&&dress.fabric==='satin'&&((dress.top==='sweetheart'&&rasterBodiceHref.startsWith('data:image/png;base64,'))||(dress.top==='square'&&allowUnreviewedVariants&&squareHref.startsWith('data:image/png;base64,')));
  const rasterEnabled=surfaceStyle==='raster'&&rasterClothHref.startsWith('data:image/png;base64,')&&dress.sketchVersion===2&&((!back&&dress.line==='aline')||allowUnreviewedVariants)&&['aline','mermaid'].includes(dress.line)&&(!back||(dress.line==='aline'&&(!dress.backline||dress.backline==='natural')))&&(dress.top==='straight'||customTopAllowed)&&(!dress.train||['normal','none'].includes(dress.train))&&!dress.bodiceDrape&&(!dress.volume||dress.volume==='normal')&&(!dress.sheen||dress.sheen==='auto')&&['satin','mikado','lace'].includes(dress.fabric)&&(!dress.color||dress.color==='white')&&(!dress.overskirt||dress.overskirt==='none')&&(!dress.liningFabric||dress.liningFabric==='none');
  dress={...dress,_masterCloth:masterEnabled||rasterEnabled};
  const master=rasterEnabled?{defs:`<filter id="${key}-neutral-white" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/></filter>`,cloth:`<g data-master-layer="cloth" data-experimental-raster="true" filter="url(#${key}-neutral-white)"><g data-master-part="skirt" clip-path="url(#${ids.skirt})">${p(skirt,`fill="${fill}"`)}<image href="${rasterClothHref}" x="0" y="0" width="360" height="500" preserveAspectRatio="none"/></g><g data-master-part="bodice" clip-path="url(#${ids.bodice})">${p(top,`fill="${fill}"`)}${dress.top==='square'&&squareHref.startsWith('data:image/png;base64,')?`<image data-bodice-asset="square" href="${squareHref}" x="42.3" y="46" width="275.4" height="395" preserveAspectRatio="none"/>`:dress.fabric==='satin'&&dress.top==='sweetheart'&&rasterBodiceHref.startsWith('data:image/png;base64,')?`<image data-bodice-asset="sweetheart" href="${rasterBodiceHref}" x="0" y="-21.93" width="360" height="549.765" preserveAspectRatio="none"/>`:dress.top==='straight'?`<image href="${rasterClothHref}" x="0" y="0" width="360" height="500" preserveAspectRatio="none"/>`:garmentDepth({...dress,back},ids,skirt,top)}</g></g>`}:masterEnabled?renderMasterSurfaces({skirtPath:skirt,topPath:top,foldPaths:clothFolds(dress),ids:{prefix:key},fabric:dress.fabric,back,fill,topOpacity:(!back&&dress.top==='illusion')||(back&&dress.backline==='illusionback')?.14:1}):null;
  const sleeves = sleevePaths(dress.top);
  const details = decorations(dress,ids);
  const garment = `<g stroke-linecap="round" stroke-linejoin="round">${trainSurface(dress,back,rasterEnabled?rasterTrainHref:'',key)}${sleeves.map(d=>p(d,`fill="${fill}" fill-opacity="${dress.top==='longsleeve'?.35:1}" stroke="${ink}" stroke-width=".5"`)).join('')}
    ${master?'':p(skirt,`fill="${fill}"`)}
    ${master?'':p(top,`fill="${fill}" fill-opacity="${(!back&&dress.top==='illusion')||(back&&dress.backline==='illusionback')?.14:1}"`)}
    ${master?master.cloth:dress.sketchVersion===2?garmentDepth({...dress,back},ids,skirt,top):''}${pencilStroke(top,.58,.82)}
    ${dress.top==='illusion'?topTreatment(dress.top,back,fill):''}
    ${back&&dress.backline==='illusionback'?p(backTop(dress.top,'lowback'),`fill="${fill}" stroke="${ink}" stroke-width=".55"`):''}
    ${dress.liningFabric&&dress.liningFabric!=='none'?`<g data-layer="lining" opacity=".7">${fabricLines({...dress,fabric:dress.liningFabric,liningFabric:'none',bodicePattern:'none',skirtPattern:'none'},ids)}</g>`:''}
    <g data-layer="outer" opacity="${dress.liningFabric&&dress.liningFabric!=='none'?.6:1}">${fabricLines({...dress,line:dress.line||'aline'},ids)}</g>
    <g clip-path="url(#${ids.skirt})">${hemDrapery(dress)}</g>
    <g clip-path="url(#${ids.bodice})">${back ? (dress.closure==='corset' ? line('M176 148 L175 178 M184 148 L185 178 M176 149 L184 155 L175 161 L185 167 L175 173 L185 178 M184 149 L176 155 L185 161 L175 167 L185 173 L175 178',.35,.85) : line('M180 142 L180 182',.28,.5)+Array.from({length:11},(_,i)=>`<circle cx="180" cy="${144+i*3.4}" r=".65" fill="#fffdfa" stroke="#827a72" stroke-width=".28"/>`).join('')) : bodiceContours(dress.top)}</g>
    ${draping(dress,ids)}${details}${partPatterns(dress,ids)}${dress.detail==='bow'?bow(back):''}
    ${dress.top!=='illusion'?topTreatment(dress.top,back,fill):''}
    ${dress.detail==='waistflower'?sprig(170,184,.55,-40,dress.sketchVersion===2)+sprig(184,183,.68,25,dress.sketchVersion===2)+sprig(194,188,.38,80,dress.sketchVersion===2):''}
    ${dress.top==='longsleeve'?`<g clip-path="url(#${ids.sleeves})" opacity=".4">${sprig(127,143,.75,-10)}${sprig(117,190,.65,-10)}${sprig(233,143,.75,10)}${sprig(243,190,.65,10)}</g>`:''}
    ${pencilStroke(skirt,.68,.86)}${dress.line==='empire' ? empireWaist(fill) : line('M164 183 Q180 187 196 183',.56,.9)}
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sketchViewport(framing).join(' ')}" class="${esc(className)}" role="img" aria-label="${esc(ariaLabel)}" data-drawing="dress" data-side="${back?'back':'front'}" ${annotatable?'style="touch-action:none"':''}>
    <defs>${master?.defs||''}${dress.sketchVersion===2?depthDefinitions(ids):''}<clipPath id="${ids.skirt}">${p(skirt)}</clipPath><clipPath id="${ids.bodice}">${p(top)}</clipPath><clipPath id="${ids.sleeves}">${sleeves.map(d=>p(d)).join('')}</clipPath><clipPath id="${ids.upper}"><rect x="120" y="90" width="120" height="51"/></clipPath><clipPath id="${ids.hem}">${dress.sketchVersion===2?p(clothSurface(dress).mapPath('M0 410 H360 V500 H0 Z')):'<rect x="0" y="410" width="360" height="90"/>'}</clipPath></defs>
    <defs><filter id="${ids.graphite}" x="0" y="0" width="360" height="500" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="2.15" numOctaves="3" seed="17" result="tooth"/><feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.25 0 0 0 -.2" result="grain"/><feComposite in="SourceGraphic" in2="grain" operator="in"/></filter></defs>
    ${veil(dress,back,false,ids)}<g ${dress.sketchVersion===2?'data-surface-finish="smooth"':`filter="url(#${ids.graphite})"`} data-pencil="drawing">${figure(back,dress.sketchVersion===2?ids:undefined)}${selected?garment:`<g opacity=".18">${p(skirt,'fill="none" stroke="#7c736a" stroke-width=".8"')}${p(top,'fill="none" stroke="#7c736a" stroke-width=".8"')}</g>`}</g>${veil(dress,back,true,ids)}
    <g data-strokes="true">${renderAnnotations(dress.strokes,back?'back':'front')}</g><g data-live-stroke="true"></g>
  </svg>`;
}
export function renderDressSheetSVG(dress,{framing='figure',...renderOptions}={}) {
  const height=sketchViewport(framing)[3];
  const front = renderDressSVG(dress,{...renderOptions,framing,side:'front',ariaLabel:'앞모습'}).replace('<svg ',`<svg width="360" height="${height}" `);
  const back = renderDressSVG(dress,{...renderOptions,framing,side:'back',ariaLabel:'뒷모습'}).replace('<svg ',`<svg x="360" width="360" height="${height}" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 ${height+20}" role="img" aria-label="드레스 앞뒤 도안"><rect width="720" height="${height+20}" fill="white"/>${front}${back}<g font-family="sans-serif" font-size="9" fill="#777" text-anchor="middle"><text x="180" y="${height+14}">FRONT</text><text x="540" y="${height+14}">BACK</text></g></svg>`;
}
export function renderLineIcon(lineId) {
  return `<svg viewBox="15 170 330 320" class="line-icon" aria-hidden="true">${p(skirtShape({line:lineId,sketchVersion:2}),'fill="#fffefd" stroke="#514b45" stroke-width="3"')}${(folds[lineId]||folds.aline).slice(0,4).map(d=>line(d,1.6,.5)).join('')}</svg>`;
}
export function renderTopIcon(top) {
  const key = `top${++counter}`;
  const topPath = TOP_PATHS[top] || TOP_PATHS.straight;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="124 76 112 116" class="top-icon" aria-hidden="true">
    <defs><clipPath id="${key}-crop"><rect x="124" y="76" width="112" height="116"/></clipPath><clipPath id="${key}-bodice">${p(topPath)}</clipPath></defs>
    <g clip-path="url(#${key}-crop)" stroke-linecap="round" stroke-linejoin="round">
      <g opacity=".65">${figure(false)}</g>
      ${sleevePaths(top).map(d=>p(d,`fill="#fffefd" fill-opacity="${top==='longsleeve'?.3:1}" stroke="${ink}" stroke-width=".85"`)).join('')}
      ${p(topPath,`fill="#fffefd" fill-opacity="${top==='illusion'?.15:1}" stroke="${ink}" stroke-width="1"`)}
      <g clip-path="url(#${key}-bodice)">${bodiceShading({fabric:'mikado',top})}${bodiceContours(top)}</g>
      ${topTreatment(top,false,'#fffefd')}
      ${line('M164 183 Q181 187 196 183',.7,.65)}
    </g></svg>`;
}
