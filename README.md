# Computer Graphics

Baosheng Jin · New York University

[View all assignments](https://Eric-Jinbaosheng.github.io/computer-graphics/) · [NYU i6 mirror](https://i6.cims.nyu.edu/~bj2410/graphics/)

## Final project · Afterfire

Can a broken vase look whole? Tap the porcelain to break it, then drag until the painted mountains line up. Switch to the side view to see how far apart the pieces still are. **Mend with gold** brings them back together and traces the cracks in gold.

[Play Afterfire](https://eric-jinbaosheng.github.io/computer-graphics/final-project/) · [Download the presentation (.pptx)](https://github.com/Eric-Jinbaosheng/computer-graphics/raw/refs/heads/main/final-project/Kinetic-Kiln.pptx) · [Read the three-minute English script](./final-project/presentation.md) · [Project source](./final-project/)

[![Afterfire opens with a porcelain vase painted with mountains and a gold sun.](./final-project/media/afterfire.jpg)](https://eric-jinbaosheng.github.io/computer-graphics/final-project/)

### How the graphics work

- **[HW11](./hw11/) · Cubic B-splines.** Revolving a [spline profile](./final-project/studio/spline.js) creates the vase. Its derivative determines the surface normals for lighting.
- **[HW3](./hw3/notes.html) · Half-spaces.** The [fracture algorithm](./final-project/fracture.js) clips half-planes on the unwrapped surface to create Voronoi cells, then maps each cell back onto the curved vase.
- **[HW9](./hw9/) · Perspective.** The [puzzle](./final-project/afterfire.js) scales and shifts each shard along viewing rays. In the side view, press **X** and slide the angle back to **0°** to see the original and displaced points line up.
- **GLSL shaders.** A vertex shader manages occlusion near the matching view. A fragment shader reveals raised gold seams outward from the tap. Three.js handles WebGL rendering, cameras, ray picking and standard materials.

### Kinetic Kiln pottery studio

[Open the studio](https://eric-jinbaosheng.github.io/computer-graphics/final-project/studio/) · [Watch the pottery walkthrough (0:59, MP4)](https://eric-jinbaosheng.github.io/computer-graphics/final-project/media/kinetic-kiln.mp4)

Drag the clay to reshape it, press **X** to inspect the spline, then apply cobalt glaze and fire the vase. Choose **Break & mend this vase** to use your own piece in Afterfire. The studio recording compares two firings of the same brushwork at 1.9 and 8.6 seconds.

## Assignments

- [Assignment 0: Introduction](https://Eric-Jinbaosheng.github.io/computer-graphics/hw0/)
- [Assignment 1: Polygon, Wave & Letter Shaders](https://Eric-Jinbaosheng.github.io/computer-graphics/hw1/)
- [Assignment 2: Ray Sphere Robot](https://Eric-Jinbaosheng.github.io/computer-graphics/hw2/)
- [Assignment 3: Ray Spheres & Cubes](https://Eric-Jinbaosheng.github.io/computer-graphics/hw3/)
- [Assignment 4: Optical Inspection — Quadric Ray Tracing](https://Eric-Jinbaosheng.github.io/computer-graphics/hw4/)
- [Assignment 5: Tidal Bloom — A Noise Garden](https://Eric-Jinbaosheng.github.io/computer-graphics/hw5/)
- [Assignment 6: Celestial Clockwork](https://Eric-Jinbaosheng.github.io/computer-graphics/hw6/)

Static HTML and JavaScript/WebGL. Open the live site in a browser with WebGL support.

- [Assignment 7: Groove Bot](https://eric-jinbaosheng.github.io/computer-graphics/hw7/) — hierarchical animation with personality buttons and motion sliders.

- [Assignment 8: Kinetic / 01](https://eric-jinbaosheng.github.io/computer-graphics/hw8/) — two-link IK, pick-and-place interaction, planted feet, and JavaScript noise.

- [Assignment 9: A Love Letter](https://eric-jinbaosheng.github.io/computer-graphics/hw9/) — perspective-aligned 3D text and a heart-shaped firework.

- [Assignment 10: Rehearsal Room](https://eric-jinbaosheng.github.io/computer-graphics/hw10/) — an animated Marching Cubes portrait of Anon Chihaya playing guitar.

- [Assignment 11: B-spline vase](https://eric-jinbaosheng.github.io/computer-graphics/hw11/) — drag the profile controls to reshape the vase and compare derivatives at each join.
