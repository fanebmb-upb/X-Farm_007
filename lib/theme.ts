import { TEXT_SIZE_STORAGE_KEY } from "./text-size.ts";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "x-farm-theme";

// Runs before the page paints so saved display choices never flash. Without a choice the farm
// opens light, which most people find easiest to read; the public pages are always dark.
export const themeInitScript = `(function(){var t;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}if(t!=="light"&&t!=="dark")t="light";var d=document.documentElement.dataset;d.theme=t;try{if(localStorage.getItem(${JSON.stringify(TEXT_SIZE_STORAGE_KEY)})==="large")d.text="large"}catch(e){}})()`;
