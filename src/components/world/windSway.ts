import * as THREE from 'three';

/**
 * Shared wind clock for vertex-shader foliage sway.
 * LandWorld advances `uWindTime` each frame (frozen when reduced-motion is requested)
 * and `uWindStrength` lets the world calm the wind without recompiling shaders.
 */
export const windUniforms = {
  uWindTime: { value: 0 },
  uWindStrength: { value: 1 },
};

/**
 * Injects a cheap GPU vertex sway into a MeshStandardMaterial used by instanced foliage.
 * - Sway is weighted by local height (y^2), so trunk bases stay planted and only canopies move.
 * - Each instance gets its own phase from its world XZ translation, so the forest never
 *   sways in lockstep.
 * - Works on any material; only the vertex stage is touched, lighting stays untouched.
 */
export function applyWindSway<T extends THREE.MeshStandardMaterial>(
  material: T,
  amplitude = 0.3,
  speed = 1.0
): T {
  const cacheKey = `windSway:${amplitude}:${speed}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uWindAmp = { value: amplitude };
    shader.uniforms.uWindSpeed = { value: speed };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;
uniform float uWindAmp;
uniform float uWindSpeed;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    vec2 windOrigin = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
  #else
    vec2 windOrigin = vec2(0.0);
  #endif
  float windPhase = windOrigin.x * 0.17 + windOrigin.y * 0.13;
  // Normalized unit-height GLBs span y in [0, 1]; square keeps roots planted while crowns sway cleanly
  float windH = clamp(transformed.y, 0.0, 1.0);
  float windWeight = windH * windH * uWindAmp * uWindStrength;
  float gust = sin(uWindTime * 1.45 * uWindSpeed + windPhase)
             + 0.45 * sin(uWindTime * 2.8 * uWindSpeed + windPhase * 1.9 + transformed.x * 1.2);
  transformed.x += gust * windWeight;
  transformed.z += cos(uWindTime * 1.15 * uWindSpeed + windPhase * 0.7) * windWeight * 0.65;
}`
      );
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}
