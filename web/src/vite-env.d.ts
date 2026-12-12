/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" makes the dev UI talk to `smoothie --dev` instead of the mock. */
  readonly VITE_SMOOTHIE_ENGINE?: string;
}
