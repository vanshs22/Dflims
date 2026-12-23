// Made from film.json. Nothing to edit here.
import { filmPreload, buildFilm, loadThings } from './core/film.js';
const FILM = await (await fetch(new URLSearchParams(location.search).get('film') || 'film.json', { cache: 'no-store' })).json();
await loadThings(FILM);
export const PRELOAD = filmPreload(FILM);
export const buildShots = (E) => buildFilm(E, FILM);
