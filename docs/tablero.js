const D = window.DATOS;
const $ = (id) => document.getElementById(id);
const soles = (n) => "S/\u00a0" + Math.round(n).toLocaleString("es-PE");
const miles = (n) => "S/\u00a0" + Math.round(n / 1000) + "\u00a0mil";
const conSigno = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + soles(Math.abs(n));
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const mes = (t) => MESES[+t.slice(5) - 1];
const NOMBRE = { Rojo: "Crítico", Ambar: "En alerta", Verde: "En plan" };
const ORDEN = { Rojo: 0, Ambar: 1, Verde: 2 };
let elegido;

const suma = (l, c) => l.reduce((t, x) => t + x[c], 0);
const visibles = () => D.proyectos.filter((p) => !$("area").value || p.area === $("area").value)
  .sort((a, b) => ORDEN[a.semaforo] - ORDEN[b.semaforo] || a.codigo.localeCompare(b.codigo));

function pintar() {
  const lista = visibles();
  if (!lista.some((p) => p.codigo === elegido)) elegido = lista[0].codigo;
  const criticos = lista.filter((p) => p.semaforo === "Rojo").length;
  $("resumen").innerHTML = [
    [`${criticos} de ${lista.length}`, "proyectos en estado crítico"],
    [soles(suma(lista, "presupuesto")), "presupuesto aprobado"],
    [soles(suma(lista, "costo_estimado")), "costo estimado al cierre"],
    [conSigno(suma(lista, "sobrecosto")), "diferencia si nada cambia"],
  ].map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join("");

  $("tabla").tBodies[0].innerHTML = lista.map((p) => `
    <tr class="${p.codigo === elegido ? "elegido" : ""}">
      <td><button data-c="${p.codigo}" aria-pressed="${p.codigo === elegido}">${p.nombre}</button></td>
      <td><span class="estado ${p.semaforo}">${NOMBRE[p.semaforo]}</span></td>
      <td class="n">${Math.round(p.avance_pct)}%</td><td class="n">${p.cpi.toFixed(2)}</td><td class="n">${p.spi.toFixed(2)}</td>
      <td class="n">${conSigno(p.sobrecosto)}</td><td>${p.decision}</td></tr>`).join("");

  const cods = new Set(lista.map((p) => p.codigo));
  $("riesgos").innerHTML = D.riesgos.filter((r) => r.estado === "Abierto" && cods.has(r.codigo)).slice(0, 5).map((r) => `
    <li><b class="v" title="Exposición">${r.exposicion}</b><div>${r.descripcion}<small>${r.nivel} · ${r.responsable}</small><small>Respuesta: ${r.respuesta}</small></div></li>`).join("");
  curva();
}

function curva() {
  const p = D.proyectos.find((x) => x.codigo === elegido);
  const s = D.avance.filter((a) => a.proyecto_id === p.id);
  const W = Math.min(640, Math.max(300, $("curva").parentElement.clientWidth)), H = 300, izq = 78, der = 96, arr = 16, aba = 30;
  const tope = Math.max(...s.flatMap((a) => [a.valor_planeado, a.valor_ganado, a.costo_real]));
  const paso = [10, 20, 25, 50, 100, 200].map((k) => k * 1000).find((k) => tope / k <= 5) || 500000;
  const max = Math.ceil(tope / paso) * paso;
  const x = (i) => izq + (i * (W - izq - der)) / Math.max(s.length - 1, 1);
  const y = (v) => H - aba - (v / max) * (H - arr - aba);
  const SER = [["valor_planeado", "--s1", "Planeado"], ["valor_ganado", "--s3", "Ganado"], ["costo_real", "--s2", "Gastado"]];

  let g = "";
  for (let v = 0; v <= max; v += paso) g += `<line x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linea)"/><text x="${izq - 8}" y="${y(v) + 4}" text-anchor="end">${v ? miles(v) : "0"}</text>`;
  const salto = W < 420 && s.length > 6 ? 2 : 1;
  s.forEach((a, i) => { if ((s.length - 1 - i) % salto) return; g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${mes(a.mes)}</text>`; });
  // etiquetas al final de cada línea, separadas para que no se encimen
  const fin = SER.map(([c, , n]) => ({ n, y: y(s.at(-1)[c]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < fin.length; i++) fin[i].y = Math.max(fin[i].y, fin[i - 1].y + 16);
  const exceso = fin.at(-1).y - (H - aba); if (exceso > 0) fin.forEach((f) => (f.y -= exceso));
  SER.forEach(([c, color]) => {
    g += `<polyline fill="none" stroke="var(${color})" stroke-width="2.5" stroke-linejoin="round" points="${s.map((a, i) => x(i) + "," + y(a[c])).join(" ")}"/>`;
    g += `<circle cx="${x(s.length - 1)}" cy="${y(s.at(-1)[c])}" r="4.5" fill="var(${color})" stroke="var(--panel)" stroke-width="2"/>`;
  });
  fin.forEach((f) => { g += `<text x="${W - der + 12}" y="${f.y + 4}">${f.n}</text>`; });
  g += `<line id="guia" y1="${arr}" y2="${H - aba}" stroke="var(--suave)" stroke-dasharray="3 3" visibility="hidden"/>`;
  const svg = $("curva");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("aria-label", `Curva de valor planeado, ganado y gastado de ${p.nombre}`);
  svg.innerHTML = g;

  $("titulo-curva").textContent = p.nombre;
  const u = s.at(-1), atraso = u.valor_planeado - u.valor_ganado, exc = u.costo_real - u.valor_ganado;
  $("lectura").textContent =
    `Hizo ${miles(Math.abs(atraso))} ${atraso > 0 ? "menos" : "más"} de trabajo que el planeado y gastó ${miles(Math.abs(exc))} ${exc > 0 ? "más" : "menos"} de lo que ese trabajo vale.`;
  $("numeros").innerHTML = `<tr><th>Mes</th>${SER.map((k) => `<th class="n">${k[2]}</th>`).join("")}</tr>` +
    s.map((a) => `<tr><td>${mes(a.mes)}</td>${SER.map(([c]) => `<td class="n">${soles(a[c])}</td>`).join("")}</tr>`).join("");

  svg.onpointermove = (e) => {
    const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.min(s.length - 1, Math.max(0, Math.round(((px - izq) / (W - izq - der)) * (s.length - 1))));
    const guia = $("guia"), globo = $("globo");
    guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i)); guia.setAttribute("visibility", "visible");
    globo.hidden = false;
    globo.innerHTML = `<b>${mes(s[i].mes)}</b>` + SER.map(([c, , n]) => `<br>${n}: ${soles(s[i][c])}`).join("");
    const pos = (x(i) / W) * r.width;
    globo.style.left = (pos > r.width / 2 ? pos - globo.offsetWidth - 12 : pos + 12) + "px";
  };
  svg.onpointerleave = () => { $("globo").hidden = true; $("guia").setAttribute("visibility", "hidden"); };
}

$("corte").textContent = `${{ nov: "noviembre" }[mes(D.corte)] || mes(D.corte)} de ${D.corte.slice(0, 4)}`;
[...new Set(D.proyectos.map((p) => p.area))].sort().forEach((a) => $("area").add(new Option(a, a)));
$("area").onchange = pintar;
$("tabla").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  elegido = b.dataset.c; pintar();
  document.querySelector(`[data-c="${elegido}"]`).focus();
};
pintar();
addEventListener("resize", curva);
