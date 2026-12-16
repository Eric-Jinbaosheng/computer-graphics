// The scalar cubic basis is from the Dec 02 class example, cubic-curves.html.
// Each segment has a unit parameter interval. Sliding the four-point window by
// one control makes endpoint derivatives comparable without reparameterization.
const Spline = (() => {
  function evalBspline(t, a, b, c, d) {
    const s = t * t, u = s * t;
    return (a * (-u + 3*s - 3*t + 1) + b * (3*u - 6*s + 4)
          + c * (-3*u + 3*s + 3*t + 1) + d * u) / 6;
  }
  function derivative(t, a, b, c, d) {
    const s = t * t;
    return (a * (-3*s + 6*t - 3) + b * (9*s - 12*t)
          + c * (-9*s + 6*t + 3) + d * 3*s) / 6;
  }
  function extend(edge, next) {
    return edge.map((v, axis) => 2*v - next[axis]);
  }
  function segments(points) {
    const last = points.length - 1;
    const keys = [extend(points[0], points[1]), ...points, extend(points[last], points[last-1])];
    return points.slice(1).map((_, i) => keys.slice(i, i+4));
  }
  function evaluate(segment, t, fn = evalBspline) {
    return [0, 1].map(axis => fn(t, ...segment.map(p => p[axis])));
  }
  function sample(curves, steps) {
    const out = [evaluate(curves[0], 0)];
    for (const curve of curves) {
      for (let i = 1; i <= steps; i++) out.push(evaluate(curve, i/steps));
    }
    return out;
  }
  return {evalBspline, derivative, segments, evaluate, sample};
})();
