export function typingTitleEffect() {
  const text = "🏪 GreenCart - Gestion des stocks actuels";
  const target = document.getElementById("typingTitle");
  const cursor = document.querySelector(".cursor");
  if (!target || !cursor) return;

  let i = 0;
  function type() {
    if (i < text.length) {
      target.textContent += text.charAt(i);
      i++;
      setTimeout(type, 80);
    } else {
      cursor.style.display = "none";
    }
  }
  type();
}

export function generatePetals() {
  const container = document.querySelector('.nf-petals');
  if (!container) return;
  const PETALS = 26;
  const EMOJIS = ['🌸', '💮', '🌺', '🌷'];

  for (let i = 0; i < PETALS; i++) {
    const s = document.createElement('span');
    s.className = 'nf-petal';
    s.textContent = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    const delay = (Math.random() * 12).toFixed(2) + 's';
    const dur = (10 + Math.random() * 10).toFixed(2) + 's';
    const x = Math.floor(Math.random() * 100) + 'vw';
    const drift = (Math.random() * 120 - 60).toFixed(0) + 'px';
    s.style.setProperty('--delay', delay);
    s.style.setProperty('--dur', dur);
    s.style.setProperty('--x', x);
    s.style.setProperty('--drift', drift);
    s.style.left = x;
    container.appendChild(s);
  }
}
