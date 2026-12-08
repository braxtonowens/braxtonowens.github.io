---
layout: page
title: few-shot annotation in CellCanvas
description: Turning a handful of labels into segmentations and particle locations across a tomogram.
importance: 4
category: research
github: https://github.com/cellcanvas/cellcanvas
---

[CellCanvas](https://github.com/cellcanvas) is an open-source platform for interactive machine learning on cryo-ET
data, developed in association with the Chan Zuckerberg Initiative. I work on its few-shot side with Kyle Harrington:
given a few labels, segment and localize the rest.

## The idea

Training a supervised network such as nnU-Net for every new target is expensive. You need many labels, and then you
wait. But good embeddings already separate most of what a biologist wants to point at. So the work moves from
training a network to two cheaper steps:

1. **Distill embedding models.** I have distilled several foundation embedding models, including SAM, CryoSIAM and
   TomoTwin, so that features for a whole tomogram are fast to compute and store.
2. **Fit a small classifier on a few labels.** With the features in hand, a few labels are enough to fit a model in
   seconds and apply it everywhere.

In my experiments so far, this rivals the accuracy of a trained nnU-Net from a few labels, at a small fraction of
the cost.

## Where it lives

The headless CellCanvas service can now select its model from the config: a random forest, or the few-shot model.
The napari-based prototype is at
[cellcanvas-prototype](https://github.com/cellcanvas/cellcanvas-prototype).
