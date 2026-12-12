import * as studio from './studio.mjs';
import {
  renderDressSVG,
  renderDressSheetSVG,
  renderLineIcon,
  renderTopIcon,
  sketchViewport,
  SKIRT_PATHS,
  TOP_PATHS
} from './dress-2d-refined.mjs';

window.DRETOUR_V050 = {
  ...studio,
  renderDressSVG: renderDressSVG,
  renderDressSheetSVG: renderDressSheetSVG,
  renderLineIcon: renderLineIcon,
  renderTopIcon: renderTopIcon,
  sketchViewport: sketchViewport,
  SKIRT_PATHS: SKIRT_PATHS,
  TOP_PATHS: TOP_PATHS
};
window.dispatchEvent(new CustomEvent('dretour:v050-ready'));
