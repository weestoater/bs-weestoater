import { ReactElement, ReactNode } from "react";
import { render as testingLibraryRender } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

interface TestWrapperProps {
  children: ReactNode;
}

const TestWrapper = ({ children }: TestWrapperProps) => (
  <MemoryRouter>{children}</MemoryRouter>
);

const renderWithRouter = (ui: ReactElement) =>
  testingLibraryRender(ui, { wrapper: TestWrapper });

export * from "@testing-library/react";
export { renderWithRouter as render, TestWrapper };
