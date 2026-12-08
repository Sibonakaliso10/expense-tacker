import { useState, useEffect } from 'react';
import {
    LayoutDashboard,
    ArrowLeftRight,
    LogOut,
    Wallet,
    PiggyBank,
    BarChart3,
    Settings as SettingsIcon,
    CircleHelp,
    Menu,
    X,
    Banknote,
    Landmark,
    User,
} from 'lucide-react';

const NAV_ITEMS = [
    {key:'overview', label: 'Overview',icon: LayoutDashboard},
    {key:'transactions', label: 'Transactions',icon: ArrowLeftRight},
    {key:'income', label: 'Income', icon: Banknote},
    {key:'accounts', label: 'Accounts', icon: Landmark},
    {key:'budgets', label: 'Budgets', icon: PiggyBank},
    {key: 'analytics', label:'Analytics', icon: BarChart3},
    {key: 'settings', label: 'Settings', icon: SettingsIcon},
    {key: 'help', label: 'Help', icon: CircleHelp},
];

function Sidebar({ activeTab, onTabChange, onLogout, profile, displayName }) {
    const [mobileOpen, setMobileOpen] = useState(false);

    useEffect(() => {
        if (!mobileOpen) return;

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setMobileOpen(false);
        };

        document.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    const handleTabChange = (key) => {
        onTabChange(key);
        setMobileOpen(false);
    };

    return (
        <>
            {/* Mobile top bar */}
            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 text-[var(--ink)] lg:hidden">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg)]">
                        <Wallet className="h-4 w-4 text-[var(--brand)]" />
                    </div>
                    <span className="text-base font-semibold tracking-tight">SpendWise</span>
                </div>
                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="rounded-lg p-2 text-[var(--ink)] transition-colors hover:bg-[var(--bg)]"
                    aria-label="Open menu"
                    aria-expanded={mobileOpen}
                >
                    <Menu className="h-5 w-5" />
                </button>
            </div>

            {/* Mobile overlay */}
            <button
                type="button"
                aria-label="Close menu overlay"
                className={`sidebar-overlay fixed inset-0 z-40 backdrop-blur-sm transition-opacity lg:hidden ${
                    mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
                }`}
                onClick={() => setMobileOpen(false)}
                tabIndex={mobileOpen ? 0 : -1}
            />

            {/* Sidebar — full viewport height on desktop; drawer on mobile */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(100%,18rem)] flex-col overflow-hidden border-r border-[var(--hairline)] bg-[var(--surface)] px-4 py-5 text-[var(--ink)] transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-72 lg:shrink-0 lg:translate-x-0 ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                }`}
            >
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className='mb-6 flex shrink-0 items-center justify-between gap-3 px-2'>
                        <div className='flex items-center gap-3'>
                            <Wallet className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
                            <span className='text-lg font-semibold tracking-tight'>SpendWise</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg p-2 text-[var(--ink)] transition-colors hover:bg-[var(--bg)] lg:hidden"
                            aria-label="Close menu"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto">
                        <ul className='space-y-1'>
                            {NAV_ITEMS.map((item) => {
                                const Icon = item.icon;
                                const isActive = activeTab === item.key;
                                return (
                                    <li key={item.key}>
                                        <button
                                            type="button"
                                            onClick={() => handleTabChange(item.key)}
                                            aria-current={isActive ? 'page' : undefined}
                                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                                                isActive
                                                    ? 'bg-[var(--bg)] text-[var(--ink)]'
                                                    : 'text-[var(--muted)] hover:bg-[var(--bg)]'
                                            }`}
                                        >
                                            <Icon className="h-4 w-4" aria-hidden="true" />
                                            {item.label}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                </div>

                <div className="mt-4 shrink-0 border-t border-[var(--hairline)] pt-4">
                    <div className="mb-3 flex min-w-0 items-center gap-3 px-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--bg)]">
                            {profile?.avatar_url ? (
                                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <User className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                            )}
                        </div>
                        <span className="truncate text-sm font-medium text-[var(--ink)]">
                            {displayName || 'Account'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onLogout}
                        className="mb-3 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--bg)]"
                    >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Logout
                    </button>
                    <p className="text-center text-xs text-[var(--muted)]">
                        <a
                            href="/privacy"
                            className="underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
                        >
                            Privacy
                        </a>
                        <span className="mx-2">·</span>
                        <a
                            href="/terms"
                            className="underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
                        >
                            Terms
                        </a>
                    </p>
                </div>
            </aside>
        </>
    );
}
// makes this component to be imported elsewhere
export default Sidebar;
