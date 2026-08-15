import {Outlet} from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

function MainLayout(){
    return(
        <div className="min-h-screen bg-slate-100">
            <Sidebar />
            <main className="ml-64 min-h-screen">
                <Navbar />
                <div className="p-6">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
export default MainLayout;