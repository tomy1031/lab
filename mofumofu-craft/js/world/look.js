// js/world/look.js — One look for screen and headset.
// On a screen the picture is graded in bloom.js. WebXR draws straight to the display, so the same curve and
// saturation run inside every material there (renderer.toneMapping = CustomToneMapping; it stays off in bloom.js's
// own render target). Import this before the first material is compiled.
import * as THREE from 'three';

const C = THREE.ShaderChunk;

// three mixes fog in after tone mapping and sRGB, which turns far islands harsh blue in VR: mix it in first.
C.tonemapping_fragment = `${C.fog_fragment}\n${C.tonemapping_fragment}`;
C.fog_fragment = '';

C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 x = max( color, vec3( 0.0 ) ) * toneMappingExposure;
    x = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 );
    vec3 g = sqrt( x );
    g = clamp( mix( vec3( dot( g, vec3( 0.299, 0.587, 0.114 ) ) ), g, 1.32 ), 0.0, 1.0 );
    return g * g;
  }`,
);

// The sun's shadow map covers the ground around the player only: let it fade out instead of ending in a line.
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
  ') * 0.2;\n\t\t\t}',
  `) * 0.2;
        vec2 edge = abs( shadowCoord.xy - 0.5 );
        shadow = mix( shadow, 1.0, smoothstep( 0.40, 0.49, max( edge.x, edge.y ) ) );
      }`,
);

export const VR_EXPOSURE = 1.04;
