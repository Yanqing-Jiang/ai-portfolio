import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import SidebarDrawer from '@/components/SidebarDrawer';
import { PROJECT_DATA } from '@/constants';

const renderDrawer = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <SidebarDrawer
        open
        onClose={() => {}}
        projectData={PROJECT_DATA}
        selectedProject={null}
        onSelectProject={() => {}}
        onGoHome={() => {}}
      />
    </MemoryRouter>,
  );

describe('SidebarDrawer Projects year toggles', () => {
  it('renders real button controls with deterministic default state (only Pre-AI collapsed)', () => {
    renderDrawer();

    for (const group of PROJECT_DATA) {
      const btn = document.querySelector<HTMLButtonElement>(
        `button[aria-controls="drawer-projects-${group.year}"]`,
      );
      expect(btn).not.toBeNull();
      expect(btn?.type).toBe('button');

      const expectedExpanded = group.year === 2021 ? 'false' : 'true';
      expect(btn).toHaveAttribute('aria-expanded', expectedExpanded);

      const list = document.getElementById(`drawer-projects-${group.year}`);
      if (group.year === 2021) {
        expect(list).toBeNull();
        expect(btn).toHaveTextContent(`Show Pre-AI projects · ${group.projects.length}`);
      } else {
        expect(list).not.toBeNull();
        expect(list?.tagName).toBe('UL');
      }
    }
  });

  it('toggles 2024 and 2023 groups via pointer click and updates aria-expanded, label, and list', async () => {
    const user = userEvent.setup();
    renderDrawer();

    const btn2024 = screen.getByRole('button', { name: /Hide 2024 projects/i });
    expect(btn2024).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('drawer-projects-2024')).toBeInTheDocument();

    await user.click(btn2024);
    expect(btn2024).toHaveAttribute('aria-expanded', 'false');
    expect(btn2024).toHaveTextContent('Show 2024 projects · 2');
    await waitFor(() => {
      expect(document.getElementById('drawer-projects-2024')).not.toBeInTheDocument();
    });

    await user.click(btn2024);
    expect(btn2024).toHaveAttribute('aria-expanded', 'true');
    expect(btn2024).toHaveTextContent('Hide 2024 projects');
    expect(document.getElementById('drawer-projects-2024')).toBeInTheDocument();

    const btn2023 = screen.getByRole('button', { name: /Hide 2023 projects/i });
    await user.click(btn2023);
    expect(btn2023).toHaveAttribute('aria-expanded', 'false');
    expect(btn2023).toHaveTextContent('Show 2023 projects · 2');
    await waitFor(() => {
      expect(document.getElementById('drawer-projects-2023')).not.toBeInTheDocument();
    });
  });

  it('supports keyboard activation (Enter and Space) while retaining focus', async () => {
    const user = userEvent.setup();
    renderDrawer();

    const btn2023 = screen.getByRole('button', { name: /Hide 2023 projects/i });
    btn2023.focus();
    expect(btn2023).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(btn2023).toHaveAttribute('aria-expanded', 'false');
    expect(btn2023).toHaveFocus();
    await waitFor(() => {
      expect(document.getElementById('drawer-projects-2023')).not.toBeInTheDocument();
    });

    await user.keyboard(' ');
    expect(btn2023).toHaveAttribute('aria-expanded', 'true');
    expect(btn2023).toHaveFocus();
    expect(document.getElementById('drawer-projects-2023')).toBeInTheDocument();
  });

  it('renders deterministic SSR markup matching default collapsed state', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/']}>
        <SidebarDrawer
          open
          onClose={() => {}}
          projectData={PROJECT_DATA}
          selectedProject={null}
          onSelectProject={() => {}}
          onGoHome={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('aria-controls="drawer-projects-2024"');
    expect(html).toContain('aria-controls="drawer-projects-2023"');
    expect(html).toContain('Hide 2024 projects');
    expect(html).toContain('Hide 2023 projects');
    expect(html).toContain('Show Pre-AI projects · 5');
  });
});
