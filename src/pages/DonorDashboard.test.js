import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import DonorDashboard from "./DonorDashboard";
import { getCurrentUser, getDonations } from "../api";

jest.mock("../api", () => ({
  getCurrentUser: jest.fn(),
  getDonations: jest.fn(),
}));

jest.mock("recharts", () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  PieChart: ({ children }) => <div>{children}</div>,
  Pie: ({ children }) => <div>{children}</div>,
  Cell: () => null,
  Legend: () => null,
}));

describe("DonorDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getCurrentUser.mockReturnValue({
      id: 10,
      fullName: "Karthik",
      email: "donor@example.com",
      role: "Donor",
      donations: 5,
    });
  });

  it("shows only the logged-in donor's unique donation without duplicates or other donors' items", async () => {
    getDonations.mockResolvedValue([
      {
        id: 1,
        donor_id: 10,
        donor_name: "Karthik",
        donor_email: "donor@example.com",
        food_name: "Vegetable Pulao",
        quantity: "20 meals",
        status: "Available",
      },
      {
        id: 1,
        donor_id: 10,
        donor_name: "Karthik",
        donor_email: "donor@example.com",
        food_name: "Vegetable Pulao",
        quantity: "20 meals",
        status: "Available",
      },
      {
        id: 2,
        donor_id: 99,
        donor_name: "Other Donor",
        donor_email: "other@example.com",
        food_name: "Pasta Trays",
        quantity: "15 meals",
        status: "Available",
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/donor"]}>
        <Routes>
          <Route path="/donor" element={<DonorDashboard />} />
        </Routes>
      </MemoryRouter>
    );

    const cards = await screen.findAllByText("Vegetable Pulao");
    expect(cards).toHaveLength(1);
    expect(screen.queryByText("Pasta Trays")).not.toBeInTheDocument();
  });

  it("shows 0 total donations when the donor has no donations even if user.donations is stale", async () => {
    getDonations.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={["/donor"]}>
        <Routes>
          <Route path="/donor" element={<DonorDashboard />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("No donations yet")).toBeInTheDocument());
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(1);
  });
});
