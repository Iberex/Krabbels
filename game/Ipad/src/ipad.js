const speler = Number(new URLSearchParams(location.search).get("speler") ?? 1);
let socket = null;

function verbind() {
  socket = new WebSocket(`ws://${location.host}`);
  socket.addEventListener("open", () => {
    stuur({ type: "hallo", rol: "ipad", speler });
    zetStatus();
  });
  socket.addEventListener("close", () => {
    zetStatus();
    setTimeout(verbind, 2000);
  });
}

function stuur(bericht) {
  if (socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(bericht));
  return true;
}

function zetStatus() {
  const verbonden = socket.readyState === WebSocket.OPEN;
  document.getElementById("status").textContent =
    `iPad ${speler}: ${verbonden ? "verbonden" : "niet verbonden"}`;
}

verbind();
