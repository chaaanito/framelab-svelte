import { writable } from 'svelte/store';
export const screen = writable('menu');
export const summary = writable({ count: 4, first: 5, between: 3 });
