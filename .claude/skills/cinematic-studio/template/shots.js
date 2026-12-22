// Made from film.json. Nothing to edit here.
import { filmPreload, buildFilm } from './core/film.js';
const FILM = await (await fetch('film.json', { cache: 'no-store' })).json();
export const PRELOAD = filmPreload(FILM);
export const buildShots = (E) => buildFilm(E, FILM);
