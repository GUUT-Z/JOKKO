import { useState } from "react";
import {Outlet} from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

function MainLayout(){
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return(
        <div className="min-h-screen bg-[#f5f7f8]">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
            {isSidebarOpen && (
                <button
                    type="button"
                    className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px] md:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                    aria-label="Fermer la navigation"
                />
            )}
            <main className="min-h-screen md:ml-[272px]">
                <Navbar onMenuClick={() => setIsSidebarOpen(true)} />
                <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
export default MainLayout;
