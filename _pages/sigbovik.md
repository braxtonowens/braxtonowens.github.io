---
layout: page
title: sigbovik
permalink: /sigbovik/
description: Real math in absurd settings. Papers for SIGBOVIK, the April-1st conference for research that is both serious and ridiculous.
nav: true
nav_order: 3.5
---

{% include viz/style.html %}

[SIGBOVIK](https://sigbovik.org) is the conference for "research" with straight-faced methods and a punchline.
These are my current entries. Each one is a joke, but every number on this page comes from a real experiment on
BYU's supercomputer.

- [A digit classifier whose only hardware is a Rubik's cube](#cube)
- [CatPEG: learned image compression, for cats only](#catpeg)

<div class="paper" id="cube" markdown="1">
<div class="kicker">Paper 1 · machine learning, without the machine</div>

## A digit classifier whose only hardware is a Rubik's cube

<div class="abstract">
We present a digit classifier whose only hardware is a Rubik's cube. Each MNIST image is shrunk to 7×7 binary
pixels. Starting from a solved cube, each pixel triggers a learned move sequence, so the image becomes a scramble.
The digit is then read off the colours of a few fixed stickers. Because the cube's moves form a group, every layer
is a permutation, and the nonlinearity comes from moves that depend on the input. With no gradients, training is a
discrete search over the cube group, and the trained model is just a printed cheat sheet. Inference is done by
hand: genuinely edge-deployed, fully auditable, and slower than anyone could possibly want.
</div>

<div class="stat-row">
  <div class="stat"><b>73.7%</b><span>MNIST test accuracy (4 stickers)</span></div>
  <div class="stat"><b>~22</b><span>cube moves per digit, by hand</span></div>
  <div class="stat"><b>16 / 49</b><span>pixels that need any moves at all</span></div>
  <div class="stat"><b>0 W</b><span>power draw at inference</span></div>
</div>

### How inference works

<div class="steps">
  <div><b>Shrink.</b> Crop the digit to its bounding box and reduce it to 7×7 black-and-white squares.</div>
  <div><b>Scramble.</b> Start from a solved cube. For every white square, do that square's moves from the cheat sheet. Black squares do nothing.</div>
  <div><b>Read.</b> Look at 4 stickers on the green face. Their colours index a 36×36 lookup table that gives the digit.</div>
</div>

### Results

The search does real work: random move sequences with the same trained lookup table reach only 18%. Reading
more stickers is almost free, because looking at a sticker costs nothing and each one multiplies the table by six.

<div class="viz-wrap">
{% include viz/cube_acc.svg %}
<div class="viz-cap">Accuracy on the 10,000 MNIST test digits, all at the same 7×7 binary resolution. Blue: the cube. Grey: baselines. The 1,296-leaf decision tree has exactly as many possible outcomes as four stickers. Hover a bar for its value.</div>
</div>

**Why it can't do much better.** The colour at one fixed sticker depends only on which sticker gets moved there,
and tracking that backwards visits at most 24 positions. So a two-sticker cube is a reversible automaton with at
most 576 states that reads each pixel once. Barrington's theorem says that permutation programs over a
non-solvable group (and the cube group is one) can compute all of NC¹, but only if they may read inputs many
times. Ours reads each pixel once, and that, not image quality, is the ceiling. Cropping the digits improved
logistic regression by 8 points but the cube by only 1–3.

**One slip ruins it.** A single wrong move anywhere drops accuracy from 73.7% to 20%, and a single skipped move to
35%. A scramble has no error correction, which motivates future work on _error-correcting cubes_.

### Try it

This is the actual printed cheat sheet and lookup table. Draw a digit (or load a real test digit) and the page turns
the cube move by move, just as a person would.
<a href="{{ '/assets/sigbovik/cube-mnist.html' | relative_url }}" target="_blank">Open it full screen ↗</a>

<iframe class="embed-frame" src="{{ '/assets/sigbovik/cube-mnist.html' | relative_url }}" title="Rubik's cube digit classifier cheat sheet and simulator" loading="lazy"></iframe>

</div>

<div class="paper" id="catpeg" markdown="1">
<div class="kicker">Paper 2 · very useless compression</div>

## CatPEG: learned image compression, for cats only

A neural image codec (encoder, quantised latent, learned entropy model, decoder) trained only on the cats of
CIFAR-10. The hypothesis: a decoder that has only ever seen cats will, at low bit rates, reconstruct _everything_
as a cat. We train it at five bit rates next to an identical codec trained on all ten classes, and compare
both with JPEG.

<div class="stat-row">
  <div class="stat"><b>+2–3 dB</b><span>better than JPEG at the same bit rate</span></div>
  <div class="stat"><b>90%</b><span>of compressed frogs judged "cat"</span></div>
  <div class="stat"><b>81%</b><span>of real, uncompressed cats judged "cat"</span></div>
  <div class="stat"><b>0.03</b><span>bits per pixel (about 30 bits per image)</span></div>
</div>

### It is a perfectly good codec

At every bit rate CatPEG beats JPEG, on cats and, slightly less, on everything else. Being raised on cats
costs it only about half a dB on dogs, trucks and frogs.

<div class="viz-wrap">
{% include viz/catpeg_rd.svg %}
<div class="viz-cap">Reconstruction quality against bit rate on the CIFAR-10 test set (32×32). Each point is one trained codec or one JPEG quality setting. Hover a point for its values.</div>
</div>

### It makes everything a cat, according to a neural network

We measure "catness" with a separately trained CIFAR-10 classifier (91% test accuracy). After CatPEG with an
adversarial decoder at 0.03 bits per pixel, the classifier calls 90% of frogs, 87% of dogs and 69% of trucks
"cat". **Compressed frogs are judged more cat-like than real cats.** An identical codec trained on all classes
does this much less, so the effect comes from the cat-only prior, not just from the low bit rate.

<div class="viz-wrap">
{% include viz/catpeg_catness.svg %}
<div class="viz-cap">Share of test images the classifier labels "cat". Grey tick: the original image. Orange: an identical codec trained on all ten classes. Blue: CatPEG. Both codecs use adversarial (GAN) decoders at 0.03 bits per pixel. Rows sorted by CatPEG.</div>
</div>

### It does not make everything a cat, according to a person

This is the honest part of the paper. With a plain squared-error loss, low-rate reconstructions are a warm, beige
"cat-coloured fog", because the decoder averages over everything it is unsure of. Adding a GAN loss makes the
decoder invent texture, but at 32×32 it invents psychedelic mottling, not ears. Classifiers see cats; people see
blur. We call this result _adversarial catness_.

<div class="row">
<div class="col-sm-5 mt-3" markdown="1">
{% include figure.liquid loading="lazy" path="assets/img/sigbovik/catpeg_samples_top.png" class="img-fluid rounded z-depth-1" zoomable=true %}
<div class="fig-legend">Squared-error codecs. Columns: original; CatPEG at 0.03, 0.13 and 0.42 bpp; all-classes codec at 0.03 bpp; JPEG at its lowest quality (~0.23 bpp). Rows: two cats, two dogs, two trucks, two frogs.</div>
</div>
<div class="col-sm-7 mt-3" markdown="1">
{% include figure.liquid loading="lazy" path="assets/img/sigbovik/catpeg_gan_top.png" class="img-fluid rounded z-depth-1" zoomable=true %}
<div class="fig-legend">Adversarial decoders. Columns: original; then, at 0.03 bpp and again at 0.13 bpp: the squared-error CatPEG decoder, all-classes GAN (weak, strong), CatPEG GAN (weak, strong). Click to zoom.</div>
</div>
</div>

**Next:** move to 64×64 aligned animal faces (AFHQ), where a cat-only decoder should finally turn dogs and foxes
into faces a person would call cats.

</div>
