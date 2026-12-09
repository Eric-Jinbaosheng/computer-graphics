// Control points are (radius, height), in centimeters, from the foot to the rim.
const initialProfile = [
  [4.6, 0], [5.1, 1.5], [8.3, 5.2], [10.4, 10.5], [10, 15.6],
  [7.5, 19.7], [3.6, 22.3], [3.4, 25.5], [4.25, 26.4]
];
let points = initialProfile.map(p => [...p]);
let segments = Spline.segments(points);
const byId = id => document.getElementById(id);
const plot = byId('plot');
const join = byId('join');
let studio;
try {
  studio = makeStudio(byId('view'));
} catch (error) {
  console.error(error);
  byId('renderError').hidden = false;
  byId('camera').disabled = true;
  byId('mark').disabled = true;
}

function svg(parent, tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}
const scale = 6.35, x = r => 151 + scale*r, y = h => 220 - scale*h;
const grid = byId('grid');
for (let h = 0; h <= 30; h += 5) {
  svg(grid, 'line', {x1:38, y1:y(h), x2:298, y2:y(h)});
  if (h % 10 === 0) svg(grid, 'text', {x:29, y:y(h)+3, 'text-anchor':'end'}).textContent = h;
}
for (let r = -15; r <= 20; r += 5) {
  svg(grid, 'line', {x1:x(r), y1:y(30), x2:x(r), y2:y(0)});
  if (r >= 0 && r <= 15) svg(grid, 'text', {x:x(r), y:237, 'text-anchor':'middle'}).textContent = r;
}
svg(grid, 'text', {x:12, y:15}).textContent = 'height (cm)';
svg(grid, 'text', {x:312, y:237, 'text-anchor':'end'}).textContent = 'radius (cm)';
for (let i = 1; i < segments.length; i++) join.add(new Option(i + ' of ' + (segments.length - 1), i));
join.value = '4';
function path(samples) {
  return samples.map(([r,h], i) => (i ? 'L' : 'M') + x(r).toFixed(2) + ',' + y(h).toFixed(2)).join(' ');
}

function showJoin() {
  const i = Number(join.value);
  const p = Spline.evaluate(segments[i], 0);
  const left = Spline.evaluate(segments[i-1], 1, Spline.derivative);
  const right = Spline.evaluate(segments[i], 0, Spline.derivative);
  const format = v => '(' + v.map(n => n.toFixed(2)).join(', ') + ')';
  byId('leftLabel').textContent = 'End of segment ' + i + ' · S′(1)';
  byId('rightLabel').textContent = 'Start of segment ' + (i+1) + ' · S′(0)';
  byId('leftValue').textContent = format(left);
  byId('rightValue').textContent = format(right);
  const knot = byId('knot');
  knot.setAttribute('cx', x(p[0]));
  knot.setAttribute('cy', y(p[1]));
  const line = byId('tangent');
  line.setAttribute('x1', x(p[0] - .65*left[0]));
  line.setAttribute('y1', y(p[1] - .65*left[1]));
  line.setAttribute('x2', x(p[0] + .65*right[0]));
  line.setAttribute('y2', y(p[1] + .65*right[1]));
  studio?.markJoin(p, byId('mark').checked);
}
function redraw() {
  segments = Spline.segments(points);
  const curve = Spline.sample(segments, 16);
  const otherSide = curve.slice().reverse().map(([r,h]) => [-r,h]);
  byId('bodyOutline').setAttribute('d', path([...curve, ...otherSide]) + 'Z');
  byId('axis').setAttribute('d', path([[0,0],[0,30]]));
  byId('curve').setAttribute('d', path(curve));
  byId('polygon').setAttribute('d', path(points));
  Array.from(byId('handles').children).forEach((handle, i) => {
    const [r,h] = points[i];
    handle.setAttribute('transform', 'translate(' + x(r) + ' ' + y(h) + ')');
    handle.setAttribute('aria-label', 'Point ' + (i+1) + ', radius ' + r.toFixed(1) + ', height ' + h.toFixed(1) + ' cm. Use arrow keys to move.');
  });
  studio?.rebuild(segments);
  showJoin();
}

function movePoint(i, r, h) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v*10)/10));
  const upper = i === points.length-1 ? 30 : points[i+1][1] - .6;
  points[i] = [clamp(r, 1.5, 14.5), i === 0 ? 0 : clamp(h, points[i-1][1]+.6, upper)];
  redraw();
}
let drag;
function localPoint(e) {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse());
}
points.forEach((_, i) => {
  const handle = svg(byId('handles'), 'g', {class:'handle', tabindex:0, role:'button'});
  svg(handle, 'circle', {class:'dot', r:3.5});
  svg(handle, 'circle', {fill:'transparent', r:7.5});
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag) return;
    e.preventDefault();
    handle.focus({preventScroll:true});
    const pos = localPoint(e);
    drag = {id:e.pointerId, i, dx:x(points[i][0])-pos.x, dy:y(points[i][1])-pos.y};
    plot.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('keydown', e => {
    const deltas = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowDown:[0,-1], ArrowUp:[0,1]};
    if (!Object.hasOwn(deltas, e.key)) return;
    e.preventDefault();
    const step = e.shiftKey ? .5 : .1, [dr,dh] = deltas[e.key];
    movePoint(i, points[i][0] + step*dr, points[i][1] + step*dh);
  });
});
plot.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const p = localPoint(e);
  movePoint(drag.i, (p.x + drag.dx - x(0))/scale, (y(0) - p.y - drag.dy)/scale);
});
plot.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) drag = undefined; });
join.addEventListener('change', showJoin);
byId('mark').addEventListener('change', showJoin);
byId('camera').onclick = () => studio?.resetView();
byId('reset').onclick = () => { points = initialProfile.map(p => [...p]); redraw(); };
redraw();
