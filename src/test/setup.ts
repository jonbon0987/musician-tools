import { installMockAudio } from './mockAudio'

// Every test file gets a mock Web Audio API before any audio module loads.
installMockAudio()
