<script setup lang="ts">
import { computed } from 'vue';
import SuitShape from './SuitShape.vue';

/**
 * Court figures of the Spanish deck (sota, caballo, rey), drawn flat in the
 * 200x300 card space. Renders an SVG <g>; must be used inside the card <svg>.
 */
const props = defineProps<{ figure: 'sota' | 'caballo' | 'rey'; suit: string }>();

const ROBE: Record<string, { main: string; dark: string }> = {
  espada: { main: '#2f5d8c', dark: '#1d3d5e' },
  basto: { main: '#4f7a28', dark: '#335218' },
  oro: { main: '#c2410c', dark: '#8a2d06' },
  copa: { main: '#b3262e', dark: '#7a141b' },
};
const robe = computed(() => ROBE[props.suit] ?? { main: '#555', dark: '#333' });

const LINE = '#2b1d10';
const SKIN = '#f3cba5';
const GOLD = '#e8b923';
const HAIR = '#6b3f1d';
</script>

<template>
  <g
    stroke-linejoin="round"
    stroke-linecap="round"
    transform="translate(100 158) scale(1.16) translate(-100 -158)"
  >
    <!-- ================= REY ================= -->
    <template v-if="figure === 'rey'">
      <!-- robe -->
      <path
        d="M58 238 L70 146 Q100 126 130 146 L142 238 Z"
        :fill="robe.main"
        :stroke="LINE"
        stroke-width="3"
      />
      <path d="M70 146 Q100 170 130 146" fill="none" :stroke="GOLD" stroke-width="5" />
      <rect x="93" y="150" width="14" height="88" :fill="GOLD" :stroke="LINE" stroke-width="2" />
      <rect
        x="66"
        y="190"
        width="68"
        height="8"
        :fill="robe.dark"
        :stroke="LINE"
        stroke-width="2"
      />
      <circle cx="100" cy="194" r="5" :fill="GOLD" :stroke="LINE" stroke-width="1.5" />
      <!-- ermine collar -->
      <path
        d="M74 146 Q100 160 126 146 Q118 138 100 136 Q82 138 74 146 Z"
        fill="#fff8ec"
        :stroke="LINE"
        stroke-width="2"
      />
      <circle v-for="x in [84, 96, 108, 118]" :key="x" :cx="x" cy="146" r="1.6" :fill="LINE" />
      <!-- head -->
      <circle cx="100" cy="114" r="18" :fill="SKIN" :stroke="LINE" stroke-width="2.5" />
      <path
        d="M83 116 Q86 142 100 144 Q114 142 117 116 Q110 126 100 126 Q90 126 83 116 Z"
        :fill="HAIR"
        :stroke="LINE"
        stroke-width="2"
      />
      <path d="M92 124 Q100 128 108 124" fill="none" :stroke="LINE" stroke-width="2" />
      <circle cx="93.5" cy="111" r="2" :fill="LINE" />
      <circle cx="106.5" cy="111" r="2" :fill="LINE" />
      <!-- crown -->
      <path
        d="M80 100 L82 78 L91 90 L100 72 L109 90 L118 78 L120 100 Z"
        :fill="GOLD"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <circle cx="100" cy="86" r="3" fill="#c8323c" />
      <!-- arm holding the suit -->
      <path d="M126 150 Q140 168 134 186" fill="none" :stroke="robe.dark" stroke-width="11" />
      <circle cx="134" cy="186" r="6" :fill="SKIN" :stroke="LINE" stroke-width="2" />
      <SuitShape :suit="suit" :x="138" :y="170" :size="46" />
    </template>

    <!-- ================= SOTA ================= -->
    <template v-else-if="figure === 'sota'">
      <!-- legs -->
      <rect
        x="84"
        y="204"
        width="12"
        height="34"
        fill="#f1e2c4"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <rect
        x="104"
        y="204"
        width="12"
        height="34"
        fill="#f1e2c4"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <!-- tunic -->
      <path
        d="M68 210 L74 150 Q100 134 126 150 L132 210 Q100 220 68 210 Z"
        :fill="robe.main"
        :stroke="LINE"
        stroke-width="3"
      />
      <path d="M74 150 Q100 162 126 150" fill="none" :stroke="GOLD" stroke-width="4" />
      <path d="M70 200 Q100 210 130 200" fill="none" :stroke="GOLD" stroke-width="4" />
      <rect x="72" y="176" width="56" height="6" :fill="robe.dark" />
      <!-- head -->
      <circle cx="100" cy="122" r="16" :fill="SKIN" :stroke="LINE" stroke-width="2.5" />
      <path
        d="M84 122 Q84 104 100 104 Q116 104 116 122 Q114 112 100 112 Q86 112 84 122 Z"
        :fill="HAIR"
        :stroke="LINE"
        stroke-width="2"
      />
      <circle cx="94" cy="122" r="1.8" :fill="LINE" />
      <circle cx="106" cy="122" r="1.8" :fill="LINE" />
      <path d="M95 130 Q100 133 105 130" fill="none" :stroke="LINE" stroke-width="1.8" />
      <!-- beret with feather -->
      <ellipse
        cx="100"
        cy="104"
        rx="22"
        ry="8"
        :fill="robe.dark"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <path
        d="M112 100 Q128 82 134 70 Q130 86 116 102 Z"
        fill="#fff8ec"
        :stroke="LINE"
        stroke-width="2"
      />
      <!-- arms: one holding the suit up -->
      <path d="M124 154 Q140 150 138 128" fill="none" :stroke="robe.dark" stroke-width="10" />
      <circle cx="138" cy="126" r="5.5" :fill="SKIN" :stroke="LINE" stroke-width="2" />
      <SuitShape :suit="suit" :x="140" :y="104" :size="42" />
      <path d="M76 154 Q66 174 72 192" fill="none" :stroke="robe.dark" stroke-width="10" />
      <circle cx="72" cy="194" r="5.5" :fill="SKIN" :stroke="LINE" stroke-width="2" />
    </template>

    <!-- ================= CABALLO ================= -->
    <template v-else>
      <!-- horse legs -->
      <g :stroke="LINE" stroke-width="2.5" fill="#d9b48a">
        <path d="M70 196 L66 236 L74 236 L78 200 Z" />
        <path d="M86 200 L86 236 L94 236 L94 202 Z" />
        <path d="M118 200 L120 236 L128 236 L126 198 Z" />
        <path d="M132 192 L142 230 L150 228 L140 190 Z" />
      </g>
      <!-- tail -->
      <path
        d="M58 176 Q42 196 52 220 Q56 200 64 186 Z"
        fill="#6b3f1d"
        :stroke="LINE"
        stroke-width="2"
      />
      <!-- horse body -->
      <ellipse cx="100" cy="186" rx="44" ry="22" fill="#e3c39d" :stroke="LINE" stroke-width="3" />
      <!-- neck & head -->
      <path
        d="M126 176 Q138 148 146 132 L164 140 Q160 150 150 160 Q144 176 138 190 Z"
        fill="#e3c39d"
        :stroke="LINE"
        stroke-width="3"
      />
      <path
        d="M146 132 Q156 124 168 132 L172 146 Q166 152 160 148 Z"
        fill="#e3c39d"
        :stroke="LINE"
        stroke-width="3"
      />
      <circle cx="158" cy="136" r="1.8" :fill="LINE" />
      <path d="M142 136 Q134 150 130 168" fill="none" stroke="#6b3f1d" stroke-width="5" />
      <path d="M150 128 L148 120 L154 126 Z" fill="#e3c39d" :stroke="LINE" stroke-width="2" />
      <!-- saddle cloth -->
      <path
        d="M80 168 L120 168 L124 200 Q100 206 76 200 Z"
        :fill="robe.main"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <path d="M78 196 Q100 202 122 196" fill="none" :stroke="GOLD" stroke-width="3.5" />
      <!-- rider -->
      <path
        d="M86 170 L90 134 Q100 126 110 134 L114 170 Z"
        :fill="robe.dark"
        :stroke="LINE"
        stroke-width="2.5"
      />
      <path d="M90 134 Q100 142 110 134" fill="none" :stroke="GOLD" stroke-width="3" />
      <circle cx="100" cy="114" r="13" :fill="SKIN" :stroke="LINE" stroke-width="2.5" />
      <circle cx="95.5" cy="113" r="1.6" :fill="LINE" />
      <circle cx="104.5" cy="113" r="1.6" :fill="LINE" />
      <path
        d="M86 108 Q100 92 114 108 Q100 102 86 108 Z"
        :fill="robe.main"
        :stroke="LINE"
        stroke-width="2"
      />
      <!-- raised arm with the suit -->
      <path d="M90 138 Q74 128 72 110" fill="none" :stroke="robe.dark" stroke-width="9" />
      <circle cx="72" cy="108" r="5" :fill="SKIN" :stroke="LINE" stroke-width="2" />
      <SuitShape :suit="suit" :x="66" :y="88" :size="38" />
    </template>
  </g>
</template>
