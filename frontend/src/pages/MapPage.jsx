import { Card } from "@/components/Card";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MapPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E9ECEF] pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C08924]">Historical Archive</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0F2747]">System Map</h2>
          <p className="mt-1 text-sm text-[#5C6470]">Vintage hand-drawn map of the Darjeeling Himalayan Railway.</p>
        </div>
        <div className="flex gap-2">
          <Button icon={Download} secondary onClick={() => {
            const link = document.createElement("a");
            link.href = "/hand-drawn-map.png";
            link.download = "DHR_Hand_Drawn_Map.png";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}>
            Download Map
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="bg-[#E9ECEF] p-4 sm:p-8 flex items-center justify-center min-h-[600px]">
          <img 
            src="/hand-drawn-map.png" 
            alt="Hand-drawn map of the Darjeeling Himalayan Railway" 
            className="w-full max-w-4xl rounded border-4 border-white shadow-xl object-contain"
          />
        </div>
      </Card>
    </div>
  );
}
