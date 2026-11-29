export function speakText(text: string, langCode: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = langCode;
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
}

export function speakCaseCode(code: string, langCode: string) {
  // Speak characters/digits clearly one by one
  const spaced = code.replace(/-/g, " ").split("").join(" ");
  speakText(`Your complaint ID is ${spaced}`, langCode);
}