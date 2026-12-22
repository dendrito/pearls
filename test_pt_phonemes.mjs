/* Portuguese sounds for the Light voices (www/pearls-pt-phonemes.js), offline. Each row is what the engine's own eSpeak
   writes (piper-wasm 1.0.0, copied from a real run) and what the voices were trained on.
   Run: node test_pt_phonemes.mjs. It must end "pt sounds: 29/29". */
import { modern, spelled, joined } from './www/pearls-pt-phonemes.js';
let ok = 0, n = 0;
const check = (name, got, want) => { n++; const y = got === want; ok += y; console.log((y ? 'PASS ' : 'FAIL ') + name, y ? '' : `got ${got}, want ${want}`); };
const same = (word, ipa, want, v = 'pt-br') => check(`${v} ${word}`, modern(ipa, v).normalize('NFC'), want.normalize('NFC'));
same('seja', 'sˈeʒæ', 'sˈeʒɐ');
same('carência', 'kˌaɾˈeɪŋsjæ', 'kˌaɾˈẽnsjɐ');
same('se fere', 'sy fˈɛɾy', 'sɪ fˈɛɾɪ');
same('pessoa', 'pˌesˈoæ', 'pˌesˈoɐ');
same('grande', 'ɡrˈɐ̃ŋdʒy', 'ɡɾˈɐ̃ndʒɪ');
same('proibido', 'prˌoɪbˈidʊ', 'pɾˌoɪbˈidʊ');
same('sobre', 'sˈobry', 'sˈobɾɪ');
same('carta', 'kˈaɾətæ', 'kˈaɾtɐ');
same('perfeito', 'pˌeɾəfˈeɪtʊ', 'pˌeɾfˈeɪtʊ');
same('terra keeps its throat sound, doubled', 'tˈɛxæ', 'tˈɛxxɐ');
same('halachá: a full rr, not a k', 'ˌalaxˈa', 'ˌalaxxˈa');
same('mar', 'mˈar', 'mˈaɾ');
same('para keeps the r between vowels', 'pˌaɾæ', 'pˌaɾɐ');
same('ponto', 'pˈoŋtʊ', 'pˈõntʊ');
same('expressões', 'ˌespresˈõjz', 'ˌespɾesˈõɪ̃z');
same('porque', 'pˈoɾəky', 'pʊɾkˈɪ');
same('alguém keeps its "ei"', 'aʊɡˈeɪŋ ˌadoˈɛsj', 'aʊɡˈeɪŋ ˌadoˈɛsj');
same('Shabbat keeps a clean t', 'ʃabˈat', 'ʃabˈat');
same('sobre', 'sˈobɹə', 'sˈobɾɨ', 'pt');
same('estar', 'ɨʃtˈaɹ', 'ɨʃtˈaɾ', 'pt');
same('Shabath in Portugal ends in t, not th', 'ʃˈabaθ', 'ʃˈabat', 'pt');
same('berachá in Portugal: the throat r doubled', 'bˌeɾɐʁˈa', 'bˌeɾɐʁʁˈa', 'pt');
/* sounds the voices never met, or met three times, never reach them */
check('no untrained sound is left', /[æyrɹə]/.test(modern('ˌumæ ɡrˈɐ̃ŋdʒy sy fˈɛɾy kˈaɾətæ por', 'pt-br')), false);
check('another language is left alone', modern('bɹˈeɪk æ', 'en-us'), 'bɹˈeɪk æ');
check('"e," is "i", not "é"', spelled('a mesa e, em geral, é boa'), 'a mesa i, em geral, é boa');
check('a word ending in e is left alone', spelled('quando se fere, dói'), 'quando se fere, dói');
check('the nasal mark stays a sound of its own', modern('kwˈɐ̃ŋdʊ', 'pt-br').includes('\u0303'), true);
check('the engine\'s spaced sounds are joined', joined('s y   f ˈ ɛ ɾ y'), 'sy fˈɛɾy');
check('sounds already joined stay as they are', joined('sy fˈɛɾy'), 'sy fˈɛɾy');
console.log(`pt sounds: ${ok}/${n}`);
process.exit(ok === n ? 0 : 1);
