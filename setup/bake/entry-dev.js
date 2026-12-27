import "./entry.js";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
// 개발용: 정적인 방(굽기 대상)을 glb로, 빛을 JSON으로 내보낸다
const BAKE = ["wallM", "ceilM", "floorM", "walnut", "woodS", "oak", "marble", "black", "solid"];
window.B3Export = async (dbg) => { const { S, scene, applyLights } = dbg; S.open = S.openT = 1; S.flick = 0; applyLights();
  const ex = new THREE.Scene(), lights = [];
  S.G.traverse(o => { if (o.isMesh && o.userData.st && BAKE.includes(o.userData.key)) { const m = new THREE.Mesh(o.geometry, o.material.clone()); m.material.name = o.userData.key; m.name = o.userData.key + "_" + ex.children.length; m.userData = { key: o.userData.key, cast: o.castShadow, recv: o.receiveShadow }; ex.add(m); } });
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isLight || !o.visible) return; const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), c = o.color;
    if (o.isSpotLight) lights.push({ t: "spot", p: p.toArray(), tg: new THREE.Vector3().setFromMatrixPosition(o.target.matrixWorld).toArray(), a: o.angle, pen: o.penumbra, i: o.intensity, c: [c.r, c.g, c.b] });
    else if (o.isPointLight) lights.push({ t: "point", p: p.toArray(), i: o.intensity, c: [c.r, c.g, c.b], d: o.distance });
    else if (o.isRectAreaLight) { const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); lights.push({ t: "rect", p: p.toArray(), dir: dir.toArray(), w: o.width, h: o.height, q: o.getWorldQuaternion(new THREE.Quaternion()).toArray(), i: o.intensity, c: [c.r, c.g, c.b] }); }
    else if (o.isHemisphereLight) lights.push({ t: "hemi", i: o.intensity }); });
  const glb = await new GLTFExporter().parseAsync(ex, { binary: true, maxTextureSize: 1024 });
  const b = new Uint8Array(glb); let str = ""; for (let i = 0; i < b.length; i += 32768) str += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return { glb: btoa(str), lights, n: ex.children.length }; };
