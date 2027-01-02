# MobileNet v1 alpha 0.25 at 224

This directory vendors the TensorFlow.js LayersModel used by the Module 3
Stage A trainer spike.

- Source: https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.25_224/model.json
- Model: MobileNet v1, alpha 0.25, input size 224x224x3
- Format: TensorFlow.js LayersModel (`model.json` plus 55 binary shards)
- Intended use: frozen transfer-learning backbone; the trainer uses the
  `conv_pw_13_relu` embedding layer
- Licence: Apache-2.0 for the TensorFlow.js model release

The original MobileNet paper and ImageNet dataset have their own attribution
and usage terms. The model is served locally by Vite; it is not downloaded at
runtime.
