---
layout: page
title: tomokin
description: Scribble on one cryo-ET slice, segment the whole tomogram, and find its kin in every tomogram like it. With a toy you can paint on.
img: assets/img/projects/tomokin/card.jpg
importance: 2
category: research
related_publications: true
---

{% include demos/style.liquid %}

**Code:** [github.com/braxtonowens/tomokin](https://github.com/braxtonowens/tomokin) (an early research prototype)

## The problem: every cell is new

A cellular tomogram is a 3D image of the inside of a frozen cell: membranes, ribosomes, filaments, storage
granules, and structures nobody has named yet. A trained segmentation network finds only the classes it was
trained on, in data that look like its training data. A biologist with a new organism has neither the labels nor
the time to make them: annotating one tomogram by hand takes hours to days.

tomokin asks for much less. You paint a few strokes per class on one slice. A small model learns from those strokes
in about a second and labels every slice. The same model is shared by all tomograms of a project, so strokes on
one tomogram also segment the others.

<div class="row">
  <div class="col-sm mt-3 mt-md-0">
    <img class="img-fluid rounded z-depth-1" src="{{ '/assets/img/projects/tomokin/tomokin_demo.gif' | relative_url }}" alt="Screen recording of tomokin: strokes on three tomograms of Hylemonella gracilis update the segmentation of all eight tomograms in the gallery." loading="lazy">
  </div>
</div>
<div class="caption">
  A recorded session on eight <em>Hylemonella gracilis</em> tomograms from the POPSICLE benchmark. Strokes are
  painted on three tomograms, and the gallery shows the prediction on all eight. The Dice score on the right is
  measured on five tomograms that received no strokes. It is low here: 17 strokes are very little. The recording is
  from an earlier build.
</div>

## Try the idea

The toy below runs in your browser. The image is synthetic: three "cells" with a membrane, in noise. Paint a few
strokes and the rest of the image is labeled.

{% include demos/scribble.liquid %}

<div class="caption">
  Pick a class, then paint on the image. Things to try: press Clear and label the image with as few strokes as you
  can. Fix the thin band of "cell interior" outside each membrane with one stroke of "outside" next to a membrane.
</div>

How the toy works:

1. **Features.** The image is cut into small patches. Each patch is described by five numbers: its brightness at
   three scales and two measures of local contrast.
2. **Strokes.** A painted patch becomes an example of its class.
3. **Prediction.** Every other patch takes the majority class of its 7 most similar painted patches.

Nothing is trained in advance, so a new class costs one stroke. The quality of the result depends on the features:
patches of the same kind must be close together in feature space.

## What the real tool does differently

Five hand-made numbers are enough for a synthetic image. They are not enough for a real tomogram, where a membrane
and the edge of a granule look the same to a brightness filter. tomokin takes its features from a vision
foundation model, [C-RADIOv4-H](https://huggingface.co/nvidia/C-RADIOv4-H), used frozen, with no training on
tomograms.

- **Features.** Each slice (an average of 8 z-slices) goes through the frozen model once. The features are stored,
  so the expensive step is never repeated while you paint.
- **Two predictors, averaged.** A nearest-neighbor vote like the toy's, and a small U-Net (about 0.23 M
  parameters) trained on the painted pixels. The U-Net also sees the image. In a simulated 16-slice session on
  POPSICLE bacteria the average scored a mean Dice of 0.45, against 0.34 for the U-Net alone and 0.40 for the
  neighbor vote alone.
- **Where to paint next.** The tool suggests the next slice: first the middle slice of each tomogram that has no
  strokes, then the slices where the model is least sure.
- **One model per project.** All tomograms of a project share the classifier, and a gallery shows every tomogram
  with the current prediction.

The benchmark behind these numbers is POPSICLE {% cite schwartzPOPSICLE2027 %}.
