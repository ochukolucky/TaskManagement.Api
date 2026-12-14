import "@testing-library/jest-dom/vitest"; // adds checks like toBeInTheDocument()
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Remove the rendered components after every test so tests never affect each other.
afterEach(() => cleanup());