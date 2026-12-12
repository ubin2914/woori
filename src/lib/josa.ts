/** Picks 이/가, 은/는 etc. by whether the last Hangul syllable has a final consonant. */
export function josa(word: string, withFinal: string, without: string) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + without;
  return word + ((c - 0xac00) % 28 ? withFinal : without);
}
