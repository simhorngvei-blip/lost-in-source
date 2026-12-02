/**
 * Adapted from Background Gradient Animation by Ali Imam / designali-in.
 * 21st.dev component demo 2068, retrieved through the official MCP.
 * https://21st.dev/@designali-in/components/background-gradient-animation
 * MIT; see THIRD_PARTY_NOTICES.md.
 *
 * Keeps the five layered radial fields, scoped to the destination instead of
 * writing document.body variables. No pointer tracking, SVG blur, Next theme
 * provider or utility dependency. The parent owns visibility/reduced motion.
 */
export function BackgroundGradientAnimation() {
 return <div className="destination-gradient-animation" aria-hidden="true" data-source="21st-designali-background-gradient-animation">
  {[1,2,3,4,5].map(layer=><div key={layer} className={`destination-gradient-field gradient-field-${layer}`}/>)}
 </div>;
}
