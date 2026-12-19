"use client";
import { createContext, useContext } from "react";
// Lets the Navbar navigate (with the page shutter) without depending on the Next app shell.
export type Nav = { go: (label: string, to: string) => void };
export const NavCtx = createContext<Nav | null>(null);
export const useNav = () => useContext(NavCtx);
