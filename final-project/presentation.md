# Afterfire

Baosheng Jin, NYU Computer Graphics

[Open the live demo](https://eric-jinbaosheng.github.io/computer-graphics/final-project/)

The talk runs for three minutes, including a 30-second live demo. Bracketed directions are for the presenter.

## 0:00–0:15  Afterfire

*[Before the talk, open Afterfire in a browser tab. Select Meiping. Keep the tab ready for slide 3.]*

This is Afterfire. Keep an eye on the gold sun. Once I break this vase, will lining up the painting put the pieces back together?

## 0:15–0:45  A cubic B-spline shapes the vase

*[Point to the dots on the left, then the two short lines on the right.]*

I started with the cubic B-spline from Homework Eleven. When I pull in the waist, nearby control points move together, so the clay bends smoothly.

Revolving that curve builds a triangle mesh. The spline derivative gives me the green tangent. From that, I calculate the red surface normal for lighting.

## 0:45–1:45  How a tap breaks the porcelain

*[0:45–1:15. Point to a small shard and a large one.]*

In Homework Three, we intersected half-spaces to make a cube. Here I scatter seeds on the unwrapped vase. Between each pair, I cut along the line halfway between them. Each seed keeps the half-plane on its side. Intersecting those half-planes gives me a Voronoi cell. I put more seeds near the tap, so I get smaller shards there.

*[1:15–1:45. Switch to the open tab or click Play Afterfire. Tap the sun. Drag until the pieces lock. Show hint gives the direction. If the demo stalls, use the two views on slide 4.]*

I’ll tap the sun. Now I’ll turn the pieces until the mountains line up. Have I fixed it?

*[Pause for a response. Choose See the side view. Press X and slide View angle to 0°, then back to 66°. Choose Mend with gold. Return to slide 4.]*

Watch the rim as I turn it sideways. Now I’ll seal the cracks.

## 1:45–2:05  The side view reveals the gaps

*[Point to the neck of the vase in each view. Both pictures come from one break, before the repair.]*

Compare the blue stripes around the rim. On the left they look continuous. On the right they’re far apart. The spacing between the pieces never changed. Only the viewing angle did.

## 2:05–2:36  Why one viewpoint works

*[Follow one gold ray with the pointer. Say “P prime” for the new point.]*

In Homework Nine, I lined up letters at different depths. Here I apply the same idea to every vertex of a shard. C is the camera. P and P prime lie on the same ray from C.

For example, if I double the distance to the camera and double the size of the shard, it covers the same pixels.

## 2:36–3:00  Mending with gold

*[Trace one gold seam across the mountains. Leave the finished vase on screen.]*

For the repair, I move the shards back into place and build raised seams along their edges. A fragment shader reveals the gold outward from the tap.

Now the vase stays together from every angle, and the gold shows exactly where we broke it. Thank you.
