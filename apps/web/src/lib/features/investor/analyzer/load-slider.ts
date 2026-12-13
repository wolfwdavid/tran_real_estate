// The only dynamic import of the slider chunk (D-16). It sits in its own module so a test can count how
// many times the panel asks for it; the panel makes one attempt per page life.
export function loadSlider(): Promise<typeof import('#lib/components/ui/slider/index.js')> {
	return import('#lib/components/ui/slider/index.js');
}
