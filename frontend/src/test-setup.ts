import { configure } from "@testing-library/react";

// The first lazy import and jsdom start-up can exceed the 1 s default on a busy machine.
configure({ asyncUtilTimeout: 5000 });
