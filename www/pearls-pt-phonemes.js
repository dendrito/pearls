/* Pearls · Portuguese sounds for the Light voices (Piper): the Brazilian ones and the one from Portugal.

   A Piper voice doesn't read letters. eSpeak turns the text into sounds, and the voice says those sounds. These four
   voices were trained with a newer eSpeak than the one Estante's engine carries (piper-wasm 1.0.0), and the two write
   Portuguese differently. The older one writes the -a of "seja" as æ, the -e of "fere" as y and the r of "grande" as r.
   The voices never met æ or y in training, and met that r three times, so they guessed: "seje", "carênce", "fera", and
   a caipira r before a vowel (22 Dec 2026).

   modern() rewrites the older eSpeak's sounds as the newer one writes them. It needs no download, so it also works for
   voices already on the device. Where the newer eSpeak would be worse for these books (it says Talmud as "talmudji"),
   the older reading stays. This worker makes the sounds with Estante's own files, which ship unmodified, and
   piper-worker.js then says them as they are (its ipa option). Test: node test_pt_phonemes.mjs.
   in: {id, text, voice: 'pt-br' | 'pt'}   out: {id, ipa} or {id, error} */
const N = '\u0303';   // the nasal mark, on its own because the text is taken apart (NFD) first
const re = s => new RegExp(s, 'gu');
const BOTH = [
  [/lj/gu, 'ʎ'],                                                     // filho
  [re(`eɪ[ŋm](?=[ˈˌ]?\\p{L})`), `e${N}ŋ`],                           // carência, tempo: a nasal e, not "ei"
  [re(`mwˈi${N}?[ŋn]`), `mˈu${N}ɪ${N}`],                             // muito
  [/([oiu])([ŋm])(?=[ˈˌ]?[pbtdszʃʒfvlɾkɡxʁ]|[\s,.;:!?]|$)/gu, `$1${N}$2`],   // ponto, com, um
  [/ŋ(?=[ˈˌ]?[pb]| [ˈˌ]?[pbm]|[,.;:!?]|\s*$)/gu, 'm'],               // the nasal takes the place of the sound after it
  [/ŋ(?= ?[ˈˌ]?[tdszʃʒfvlɾn])/gu, 'n'],
  [re(`${N}m(?= [ˈˌ]?[tdszʃʒfvlɾn])`), `${N}n`], [re(`${N}m(?= [ˈˌ]?[kɡxaeiouɐɛɔɪʊ])`), `${N}ŋ`],   // com, um before another word
  [re(`o${N}j`), `o${N}ɪ${N}`],                                      // expressões
  [/([iɪ])(?=[ˈˌ]?[aeouɐɛɔ]| [ˈˌ]?[aeouɐɛɔʊ])/gu, '$1ʲ'],            // dia, que o
  [/(eɪ)(?=ʊ)/gu, '$1ʲ'],                                            // meio
  [/ow/gu, 'oʊ'],                                                    // ou
  [/ʊ(?= [ˈˌ]?[aeiouɐɛɔɪʊ])/gu, 'w'],
];
const RULES = {
  'pt-br': [
    [/æ/gu, 'ɐ'], [/y/gu, 'ɪ'],                                      // seja, fere
    [/r/gu, 'ɾ'],                                                    // grande, sobre, por: the tap
    [/ɾə(?=[ˈˌ]?[^\saeiouɐɛɔɪʊə])/gu, 'ɾ'],                          // perfeito: r straight before the consonant
    [/pˈoɾk(?:ɪ|j)(?=[\s,.;:!?]|$)/gu, 'pʊɾkˈɪ'],                    // porque: the stress is on the end
    [/x/gu, 'xx'],                                                   // the rr of carro, and the ḥ of halachá: said once, Ilana
                                                                     // and Leo made it a k (Curió heard "kalá"), doubled it is a
                                                                     // full Brazilian rr in every voice (Curió, 22 Dec 2026)
    ...BOTH],
  pt: [
    [/[ɹr]/gu, 'ɾ'],                                                 // the same r for Portugal
    [/ɾ[əɨ](?=[ˈˌ]?[^\saeiouɐɛɔɪʊəɨ])/gu, 'ɾ'],
    [/ə/gu, 'ɨ'],                                                    // the closed e of Portugal
    [/θ/gu, 't'],                                                    // Shabath: the "th" that keeps a Brazilian t pure is an
                                                                     // English th in Portugal's eSpeak, a sound Jacó never learned
    [/ʁ/gu, 'ʁʁ'],                                                   // the throat r doubled, as for Brazil
    ...BOTH],
};
export function modern(ipa, voice) {
  let s = String(ipa).normalize('NFD');
  for (const [a, b] of RULES[voice] || []) s = s.replace(a, b);
  return s;   // still taken apart: the voice's table has the nasal mark as a sound of its own
}

/* the engine hands its sounds back with a space after each one ("s ˈ e ʒ æ"), and a real space as a sound of its own */
export const joined = s => { const c = [...String(s)]; return c.every((x, i) => i % 2 === 0 || x === ' ') ? c.filter((x, i) => i % 2 === 0).join('') : String(s); };

/* "e" (and) before a comma came out as "é" (is): the older eSpeak takes it for the name of the letter */
export const spelled = t => String(t).replace(/(?<![\p{L}\p{M}’'-])([eE])(?=\s*[,;:])/gu, (m, e) => e === 'E' ? 'I' : 'i');

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let engine = null;
  const start = () => engine ||= (async () => {
    const [store, phon] = await Promise.all([import('./voice-store.js'), import('./voice-phonemize.js')]);
    await phon.init(async url => { const hit = await store.read(url); if (!hit) throw new Error('this voice is not downloaded on this device'); return hit; });
    return phon;
  })().catch(e => { engine = null; throw e; });
  self.onmessage = async ({ data: m }) => {
    try {
      const phon = await start();
      self.postMessage({ id: m.id, ipa: modern(joined((await phon.phonemize(spelled(m.text), m.voice)).phonemes), m.voice) });
    } catch (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); }
  };
}
