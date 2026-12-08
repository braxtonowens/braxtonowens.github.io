---
layout: page
title: POPSICLE
description: Benchmark datasets for segmentation and localization in cryo-ET.
importance: 5
category: research
related_publications: true
---

POPSICLE is a benchmark suite for segmentation and localization in cryo-ET, built on the
[CryoET Data Portal](https://cryoetdataportal.czscience.com). I am a co-author
{% cite schwartzPOPSICLE2027 %}; the paper was accepted to WACV 2027.

- Paper: [arXiv:2606.10255](https://arxiv.org/abs/2606.10255)
- Data: [biohub/popsicle on Hugging Face](https://huggingface.co/datasets/biohub/popsicle)

Methods in this field are hard to compare, because each paper tends to pick its own tomograms and its own metric. A
shared benchmark fixes the data and the scoring so that a number means the same thing in two papers.

I use it myself. The numbers on my [tomokin]({{ '/projects/tomokin/' | relative_url }}) page come from a simulated
annotation session on POPSICLE's bacterial tomograms.
