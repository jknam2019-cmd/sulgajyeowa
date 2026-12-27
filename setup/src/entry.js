import { create, glassType } from "./engine.js";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
// 바(마셔 봅시다)와 술장(우리들의 술장)이 같은 three.js 묶음을 함께 쓴다
window.B3Engine = { create, glassType, lib: { THREE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, GTAOPass, RectAreaLightUniformsLib } };
