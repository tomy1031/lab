// js/systems/crafting.js — Crafting check & execution shared between Desktop UI, Workbench & VR Wrist Menu.
import { ITEMS, RECIPES } from '../core/constants.js';

export function canCraft(state, recipe) {
  if (!recipe) return false;
  if (state.settings.creative) return true;
  for (const [matId, need] of Object.entries(recipe.in)) {
    if (!state.hasItem(matId, need)) return false;
  }
  return true;
}

export function craftRecipe(state, recipeId, audio = null) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'not_found' };
  if (!canCraft(state, recipe)) return { ok: false, reason: 'missing_materials' };

  if (!state.settings.creative) {
    for (const [matId, need] of Object.entries(recipe.in)) {
      state.consumeItem(matId, need);
    }
  }

  state.addItem(recipe.out, recipe.count);
  state.recordCraft(recipe.out);

  // Auto-select or offer in hotbar if not already there and a slot is free? Keep user's hotbar intact, emit event
  if (audio) audio.playCraft();
  return { ok: true, recipe, item: ITEMS[recipe.out] };
}
