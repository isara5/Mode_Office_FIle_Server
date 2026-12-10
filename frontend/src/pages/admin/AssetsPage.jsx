import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Database,
  User,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  QrCode,
  Printer,
  Download,
  Search,
  Eye,
  Copy,
  Check,
  History,
  Cpu,
  HardDrive,
  Layers,
  X,
  ClipboardCheck,
  Monitor,
  Laptop,
  ScanLine,
  Network,
  BatteryCharging,
  Keyboard,
  Mouse,
  Phone,
  Tv,
  Server,
  Armchair,
  Camera,
  Projector as ProjectorIcon,
  CarFront,
  ForkKnife,
  PlugZap,
  NotebookPen,
  Boxes,
} from "lucide-react";
import { AssetsAPI, UsersAPI, BASE_URL } from "../../api";
import { Modal } from "../../components/Modal";
import { AssetSurveyPage } from "./AssetSurveyPage";
import { AssetDetailsPage } from "./AssetDetailsPage";
import { ALL_ASSET_TYPES, ASSET_CLASSES, ASSET_CLASS_TYPES } from "../../utils/asset-categories";

// Quick timeAgo helper
const timeAgo = (dateInput) => {
  if (!dateInput) return "";
  const diffMs = new Date() - new Date(dateInput);
  const diffSecs = Math.floor(diffMs / 1000);
  if (diffSecs < 60) return `${diffSecs}s ago`;
  const diffMins = Math.floor(diffSecs / 60);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return `yesterday`;
  return `${diffDays}d ago`;
};

const ASSET_PAGE_SIZE = 10;

function resolveAssetClass(asset) {
  if (asset.asset_class) return asset.asset_class;
  const type = asset.equipment_category || asset.category;
  return ASSET_CLASSES.find((assetClass) => ASSET_CLASS_TYPES[assetClass].includes(type)) || "Other";
}

function resolveAssetType(asset) {
  const type = asset.equipment_category || asset.category;
  return type || "";
}

// Type-specific fields are stored in inventory_details; common asset fields have dedicated columns.
const CATEGORY_FORM_FIELDS = {
  Laptop: [
    { name: "screen_size", label: "Screen size" },
    { name: "battery_condition", label: "Battery condition", options: ["Good", "Fair", "Replace"] },
    { name: "charger_included", label: "Charger included", options: ["Yes", "No"] },
    { name: "docking_station", label: "Docking station", options: ["Yes", "No"] },
  ],
  Desktop: [
    { name: "form_factor", label: "Form factor", options: ["Tower", "Small form factor", "All-in-one"] },
    { name: "monitor_included", label: "Monitor included", options: ["Yes", "No"] },
    { name: "power_supply", label: "Power supply" },
  ],
  Computer: [
    { name: "computer_type", label: "Computer type", options: ["Workstation", "All-in-one", "Other"] },
    { name: "form_factor", label: "Form factor" },
  ],
  Printer: [
    { name: "printer_type", label: "Printer type", options: ["Laser", "Inkjet", "Dot matrix", "Thermal", "Other"] },
    { name: "print_color", label: "Color printing", options: ["Color", "Monochrome"] },
    { name: "duplex_printing", label: "Duplex printing", options: ["Yes", "No"] },
    { name: "paper_size", label: "Supported paper size" },
    { name: "print_speed_ppm", label: "Print speed (pages/min)", type: "number" },
    { name: "page_counter", label: "Page counter", type: "number" },
    { name: "connection_type", label: "Connection", options: ["USB", "Network", "USB and network", "Other"] },
  ],
  Photocopier: [
    { name: "copy_speed_ppm", label: "Copy speed (pages/min)", type: "number" },
    { name: "paper_size", label: "Supported paper size" },
    { name: "duplex_copying", label: "Duplex copying", options: ["Yes", "No"] },
    { name: "document_feeder", label: "Document feeder", options: ["Yes", "No"] },
    { name: "page_counter", label: "Page counter", type: "number" },
    { name: "print_color", label: "Color copying", options: ["Color", "Monochrome"] },
  ],
  Scanner: [
    { name: "scanner_type", label: "Scanner type", options: ["Flatbed", "Sheet-fed", "Handheld", "Other"] },
    { name: "optical_resolution", label: "Optical resolution (DPI)", type: "number" },
    { name: "scan_size", label: "Maximum scan size" },
    { name: "duplex_scanning", label: "Duplex scanning", options: ["Yes", "No"] },
    { name: "document_feeder", label: "Document feeder", options: ["Yes", "No"] },
  ],
  Monitor: [
    { name: "screen_size", label: "Screen size" },
    { name: "display_resolution", label: "Resolution" },
    { name: "panel_type", label: "Panel type", options: ["LCD", "LED", "OLED", "Other"] },
    { name: "refresh_rate", label: "Refresh rate (Hz)", type: "number" },
    { name: "video_inputs", label: "Video inputs" },
  ],
  Landphone: [
    { name: "phone_type", label: "Phone type", options: ["Desk phone", "Cordless", "Conference phone", "Other"] },
    { name: "extension_number", label: "Extension number" },
    { name: "line_type", label: "Line type", options: ["Analogue", "VoIP", "Other"] },
    { name: "handset_condition", label: "Handset condition", options: ["Good", "Fair", "Faulty"] },
  ],
  "Smart board": [
    { name: "screen_size", label: "Screen size" },
    { name: "display_resolution", label: "Resolution" },
    { name: "touch_technology", label: "Touch technology" },
    { name: "connectivity", label: "Connectivity" },
    { name: "accessories", label: "Included accessories" },
  ],
  Tv: [
    { name: "screen_size", label: "Screen size" },
    { name: "display_resolution", label: "Resolution" },
    { name: "smart_features", label: "Smart TV features", options: ["Yes", "No"] },
    { name: "video_inputs", label: "Video inputs" },
  ],
  "Shredder machine": [
    { name: "cut_type", label: "Cut type", options: ["Strip", "Cross-cut", "Micro-cut"] },
    { name: "security_level", label: "Security level" },
    { name: "sheet_capacity", label: "Sheet capacity", type: "number" },
    { name: "bin_capacity", label: "Bin capacity (litres)", type: "number" },
  ],
  Projector: [
    { name: "projection_technology", label: "Projection technology", options: ["LCD", "DLP", "LED", "Other"] },
    { name: "brightness_lumens", label: "Brightness (lumens)", type: "number" },
    { name: "display_resolution", label: "Resolution" },
    { name: "lamp_hours", label: "Lamp hours", type: "number" },
    { name: "projection_inputs", label: "Inputs" },
  ],
  UPS: [
    { name: "capacity_va", label: "Capacity (VA)", type: "number" },
    { name: "battery_type", label: "Battery type" },
    { name: "backup_minutes", label: "Backup time (minutes)", type: "number" },
    { name: "outlet_count", label: "Outlet count", type: "number" },
    { name: "battery_replacement_date", label: "Battery replacement date", type: "date" },
  ],
  Networking: [
    { name: "network_device_type", label: "Device type", options: ["Router", "Switch", "Access point", "Firewall", "Other"] },
    { name: "port_count", label: "Port count", type: "number" },
    { name: "network_speed", label: "Network speed" },
    { name: "firmware_version", label: "Firmware version" },
    { name: "rack_location", label: "Rack / location" },
  ],
  Furniture: [
    { name: "furniture_type", label: "Furniture type", options: ["Desk", "Chair", "Cabinet", "Table", "Shelf", "Other"] },
    { name: "dimensions", label: "Dimensions" },
    { name: "seating_capacity", label: "Seating capacity", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  Keyboard: [
    { name: "keyboard_type", label: "Keyboard type", options: ["Standard", "Ergonomic", "Other"] },
    { name: "keyboard_layout", label: "Layout" },
    { name: "connection_type", label: "Connection", options: ["USB", "Wireless", "Other"] },
  ],
  Mouse: [
    { name: "mouse_type", label: "Mouse type", options: ["Optical", "Laser", "Trackball", "Other"] },
    { name: "connection_type", label: "Connection", options: ["USB", "Wireless", "Other"] },
    { name: "dpi", label: "DPI", type: "number" },
  ],
  Server: [
    { name: "server_form_factor", label: "Form factor", options: ["Rack", "Tower", "Blade", "Other"] },
    { name: "rack_location", label: "Rack / location" },
    { name: "power_supply_count", label: "Power supply count", type: "number" },
    { name: "warranty_expiry", label: "Warranty expiry", type: "date" },
  ],
  "Storage Device": [
    { name: "storage_device_type", label: "Storage type", options: ["External HDD", "External SSD", "NAS", "Other"] },
    { name: "capacity", label: "Capacity" },
    { name: "interface", label: "Interface" },
    { name: "encrypted", label: "Encrypted", options: ["Yes", "No"] },
  ],
  Camera: [
    { name: "camera_type", label: "Camera type", options: ["Digital camera", "Webcam", "CCTV", "Other"] },
    { name: "camera_resolution", label: "Resolution" },
    { name: "lens_details", label: "Lens details" },
    { name: "accessories", label: "Included accessories" },
  ],
  Speaker: [
    { name: "speaker_type", label: "Speaker type", options: ["Internal", "External", "Conference", "Other"] },
    { name: "output_power", label: "Output power (W)", type: "number" },
    { name: "connection_type", label: "Connection" },
  ],
  Microphone: [
    { name: "microphone_type", label: "Microphone type", options: ["Built-in", "Desktop", "Conference", "Other"] },
    { name: "connection_type", label: "Connection" },
    { name: "microphone_condition", label: "Condition", options: ["Good", "Fair", "Faulty"] },
  ],
  Modem: [
    { name: "modem_type", label: "Modem type", options: ["Internal", "External", "Broadband", "Other"] },
    { name: "interface", label: "Interface" },
    { name: "network_speed", label: "Maximum speed" },
  ],
  "Floppy Disk": [
    { name: "drive_type", label: "Drive type", options: ["Internal", "External"] },
    { name: "interface", label: "Interface" },
    { name: "capacity", label: "Capacity" },
  ],
  "CD/DVD Drive": [
    { name: "drive_type", label: "Drive type", options: ["CD-ROM", "DVD-ROM", "DVD writer", "External"] },
    { name: "interface", label: "Interface" },
  ],
  Chair: [
    { name: "chair_type", label: "Chair type", options: ["Office", "Visitor", "Conference", "Other"] },
    { name: "adjustable", label: "Height adjustable", options: ["Yes", "No"] },
    { name: "room_location", label: "Room / location" },
  ],
  Desk: [
    { name: "desk_type", label: "Desk type", options: ["Workstation", "Executive", "Reception", "Other"] },
    { name: "drawers", label: "Drawer count", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  Table: [
    { name: "table_type", label: "Table type", options: ["Meeting", "Work", "Dining", "Other"] },
    { name: "seating_capacity", label: "Seating capacity", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  Cabinet: [
    { name: "cabinet_type", label: "Cabinet type", options: ["Storage", "Filing", "Display", "Other"] },
    { name: "shelf_count", label: "Shelf count", type: "number" },
    { name: "lockable", label: "Lockable", options: ["Yes", "No"] },
    { name: "room_location", label: "Room / location" },
  ],
  "Filing Cabinet": [
    { name: "drawer_count", label: "Drawer count", type: "number" },
    { name: "lockable", label: "Lockable", options: ["Yes", "No"] },
    { name: "room_location", label: "Room / location" },
  ],
  Shelf: [
    { name: "shelf_count", label: "Shelf count", type: "number" },
    { name: "load_capacity", label: "Load capacity" },
    { name: "room_location", label: "Room / location" },
  ],
  Sofa: [
    { name: "seating_capacity", label: "Seating capacity", type: "number" },
    { name: "upholstery", label: "Upholstery" },
    { name: "room_location", label: "Room / location" },
  ],
  "Other Furniture": [
    { name: "dimensions", label: "Dimensions" },
    { name: "room_location", label: "Room / location" },
  ],
  Spoon: [
    { name: "material", label: "Material", options: ["Stainless steel", "Plastic", "Silver", "Other"] },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Fork: [
    { name: "material", label: "Material", options: ["Stainless steel", "Plastic", "Silver", "Other"] },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Knife: [
    { name: "material", label: "Material", options: ["Stainless steel", "Plastic", "Other"] },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Plate: [
    { name: "material", label: "Material", options: ["Ceramic", "Glass", "Plastic", "Other"] },
    { name: "plate_size", label: "Size" },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Bowl: [
    { name: "material", label: "Material", options: ["Ceramic", "Glass", "Plastic", "Other"] },
    { name: "capacity", label: "Capacity" },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Cup: [
    { name: "material", label: "Material", options: ["Ceramic", "Glass", "Plastic", "Other"] },
    { name: "capacity", label: "Capacity" },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  Glass: [
    { name: "capacity", label: "Capacity" },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  "Serving Tray": [
    { name: "material", label: "Material" },
    { name: "tray_size", label: "Size" },
    { name: "quantity", label: "Quantity", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  "Cutlery Set": [
    { name: "set_contents", label: "Set contents" },
    { name: "set_size", label: "Pieces per set", type: "number" },
    { name: "material", label: "Material" },
    { name: "quantity", label: "Number of sets", type: "number" },
    { name: "storage_location", label: "Storage location" },
  ],
  "Other Cutlery": [
    { name: "item_description", label: "Item description" },
    { name: "material", label: "Material" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Pen: [
    { name: "pen_type", label: "Pen type", options: ["Ballpoint", "Fountain", "Marker", "Other"] },
    { name: "color", label: "Ink colour" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Pencil: [
    { name: "pencil_type", label: "Pencil type", options: ["Graphite", "Coloured", "Mechanical", "Other"] },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Paper: [
    { name: "paper_size", label: "Paper size" },
    { name: "paper_weight", label: "Weight (GSM)", type: "number" },
    { name: "quantity", label: "Sheets / reams", type: "number" },
  ],
  Stapler: [
    { name: "stapler_type", label: "Stapler type", options: ["Desktop", "Heavy duty", "Electric", "Other"] },
    { name: "staple_size", label: "Staple size" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Puncher: [
    { name: "hole_count", label: "Hole count", type: "number" },
    { name: "sheet_capacity", label: "Sheet capacity", type: "number" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Folder: [
    { name: "folder_type", label: "Folder type", options: ["File folder", "Ring binder", "Document wallet", "Other"] },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Calculator: [
    { name: "calculator_type", label: "Calculator type", options: ["Basic", "Scientific", "Printing", "Other"] },
    { name: "power_source", label: "Power source" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  Fan: [
    { name: "fan_type", label: "Fan type", options: ["Ceiling", "Pedestal", "Wall", "Table", "Other"] },
    { name: "power_rating_w", label: "Power rating (W)", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  "Air Conditioner": [
    { name: "capacity_btu", label: "Capacity (BTU)", type: "number" },
    { name: "power_rating_w", label: "Power rating (W)", type: "number" },
    { name: "room_location", label: "Room / location" },
    { name: "last_service_date", label: "Last service date", type: "date" },
  ],
  Refrigerator: [
    { name: "capacity_litres", label: "Capacity (litres)", type: "number" },
    { name: "door_count", label: "Door count", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  "Electric Kettle": [
    { name: "capacity_litres", label: "Capacity (litres)", type: "number" },
    { name: "power_rating_w", label: "Power rating (W)", type: "number" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  "Water Dispenser": [
    { name: "dispenser_type", label: "Dispenser type", options: ["Hot and cold", "Cold only", "Other"] },
    { name: "room_location", label: "Room / location" },
  ],
  Car: [
    { name: "registration_number", label: "Registration number" },
    { name: "engine_number", label: "Engine number" },
    { name: "fuel_type", label: "Fuel type" },
    { name: "odometer_km", label: "Odometer (km)", type: "number" },
  ],
  Van: [
    { name: "registration_number", label: "Registration number" },
    { name: "engine_number", label: "Engine number" },
    { name: "fuel_type", label: "Fuel type" },
    { name: "seating_capacity", label: "Seating capacity", type: "number" },
    { name: "odometer_km", label: "Odometer (km)", type: "number" },
  ],
  Motorcycle: [
    { name: "registration_number", label: "Registration number" },
    { name: "engine_number", label: "Engine number" },
    { name: "fuel_type", label: "Fuel type" },
    { name: "odometer_km", label: "Odometer (km)", type: "number" },
  ],
  "Other Vehicle": [
    { name: "registration_number", label: "Registration number" },
    { name: "vehicle_details", label: "Vehicle details" },
  ],
  "Other Asset": [
    { name: "asset_type_details", label: "Asset type / specifications" },
    { name: "accessories", label: "Included accessories" },
  ],
  "Other Equipment": [
    { name: "asset_type_details", label: "Equipment type / specifications" },
    { name: "accessories", label: "Included accessories" },
  ],
  "Other Stationery": [
    { name: "item_description", label: "Item description" },
    { name: "quantity", label: "Quantity", type: "number" },
  ],
  "Other Appliance": [
    { name: "appliance_details", label: "Appliance details" },
    { name: "power_rating_w", label: "Power rating (W)", type: "number" },
    { name: "room_location", label: "Room / location" },
  ],
  Other: [
    { name: "asset_type_details", label: "Asset type / specifications" },
    { name: "accessories", label: "Included accessories" },
  ],
};

const CATEGORY_ICONS = {
  Equipment: Laptop,
  Furniture: Armchair,
  Cutlery: ForkKnife,
  Stationery: NotebookPen,
  Appliances: PlugZap,
  Vehicles: CarFront,
  Other: Boxes,
  Laptop,
  Desktop: Cpu,
  Computer: Cpu,
  Printer,
  Photocopier: Printer,
  Scanner: ScanLine,
  Monitor,
  Landphone: Phone,
  "Smart board": Monitor,
  Tv,
  "Shredder machine": Layers,
  Projector: ProjectorIcon,
  UPS: BatteryCharging,
  Networking: Network,
  Keyboard,
  Mouse,
  Server,
  "Storage Device": HardDrive,
  Camera,
  Speaker: Monitor,
  Microphone: Phone,
  Modem: Network,
  "Floppy Disk": HardDrive,
  "CD/DVD Drive": HardDrive,
};

const EDITABLE_ASSET_FIELDS = [
  "asset_id",
  "asset_class",
  "equipment_category",
  "equipment_name",
  "brand",
  "model",
  "serial_id",
  "asset_tag_number",
  "processor",
  "ram",
  "storage",
  "operating_system",
  "ip_address",
  "division",
  "assigned_officer",
  "designation",
  "equipment_condition",
  "operational_status",
  "remarks",
  "description",
  "purchase_date",
  "purchased_from",
  "premises",
  "maintained_by",
  "manufacturer",
  "material",
  "asset_size",
  "color",
  "shape",
  "total_cost",
  "warranty",
  "other_info",
  "inventory_details",
];

export function AssetsPage() {
  const [data, setData] = useState({ stats: {}, assets: [], activities: [] });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedType, setSelectedType] = useState("All");
  const [assetListSearch, setAssetListSearch] = useState("");
  const [assetListClass, setAssetListClass] = useState("All");
  const [assetListType, setAssetListType] = useState("All");
  const [assetListDivision, setAssetListDivision] = useState("All");
  const [visibleAssetCount, setVisibleAssetCount] = useState(ASSET_PAGE_SIZE);
  const [selectedRegisterAssetId, setSelectedRegisterAssetId] = useState(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedAssetForQr, setSelectedAssetForQr] = useState(null);
  const [selectedAssetForHistory, setSelectedAssetForHistory] = useState(null);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [selectedAssetIds, setSelectedAssetIds] = useState([]);
  const [batchQrModalOpen, setBatchQrModalOpen] = useState(false);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [editAsset, setEditAsset] = useState(null);
  const [copiedSerial, setCopiedSerial] = useState(null);

  // Form State
  const initialForm = {
    asset_id: "",
    asset_class: "Equipment",
    equipment_category: "Laptop",
    equipment_name: "Laptop computer",
    brand: "",
    model: "",
    serial_id: "",
    asset_tag_number: "",
    processor: "",
    storage: "",
    ram: "",
    operating_system: "",
    ip_address: "",
    division: "Accounts",
    assigned_officer: "",
    designation: "",
    equipment_condition: "Good",
    operational_status: "In use",
    remarks: "",
    assigned_user_id: "",
    description: "",
    purchase_date: "",
    purchased_from: "",
    premises: "",
    maintained_by: "",
    manufacturer: "",
    material: "",
    asset_size: "",
    color: "",
    shape: "",
    total_cost: "",
    warranty: "",
    other_info: "",
    inventory_details: {},
  };

  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);
  const printAreaRef = useRef(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [assetsRes, usersRes] = await Promise.all([
        AssetsAPI.list(),
        UsersAPI.list(),
      ]);
      setData(assetsRes.data);
      setUsers(usersRes.data);
    } catch (err) {
      console.error("Failed to fetch assets", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openAssetDetails = (asset) => {
    setSelectedAsset(asset);
    const params = new URLSearchParams(window.location.search);
    params.set("asset", asset.asset_id);
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  };

  const closeAssetDetails = () => {
    setSelectedAsset(null);
    const params = new URLSearchParams(window.location.search);
    params.delete("asset");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  };

  const openSurvey = () => {
    setSelectedAsset(null);
    setSurveyOpen(true);
  };

  const openCreate = () => {
    setEditAsset(null);
    setForm(initialForm);
    setImageFile(null);
    setImagePreview(null);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditAsset(a);
    setForm({
      asset_id: a.asset_id || "",
      asset_class: resolveAssetClass(a),
      equipment_category: resolveAssetType(a),
      equipment_name: a.equipment_name || a.asset_name || "",
      brand: a.brand || "",
      model: a.model || "",
      serial_id: a.serial_id || "",
      asset_tag_number: a.asset_tag_number || "",
      processor: a.processor || "",
      storage: a.storage || "",
      ram: a.ram || "",
      operating_system: a.operating_system || "",
      ip_address: a.ip_address || "",
      division: a.division || "",
      assigned_officer: a.assigned_officer || "",
      designation: a.designation || "",
      equipment_condition: a.equipment_condition || "Good",
      operational_status: a.operational_status || a.status || "In use",
      remarks: a.remarks || "",
      assigned_user_id: a.assigned_user_id || "",
      description: a.description || "",
      purchase_date: a.purchase_date ? String(a.purchase_date).slice(0, 10) : "",
      purchased_from: a.purchased_from || "",
      premises: a.premises || "",
      maintained_by: a.maintained_by || "",
      manufacturer: a.manufacturer || "",
      material: a.material || "",
      asset_size: a.asset_size || "",
      color: a.color || "",
      shape: a.shape || "",
      total_cost: a.total_cost || "",
      warranty: a.warranty || "",
      other_info: a.other_info || "",
      inventory_details: typeof a.inventory_details === "string"
        ? (() => { try { return JSON.parse(a.inventory_details); } catch { return {}; } })()
        : a.inventory_details || {},
    });
    setImageFile(null);
    setImagePreview(a.image_path ? `${BASE_URL}/${a.image_path.replace(/\\/g, "/")}` : null);
    setError("");
    setModalOpen(true);
  };

  const openQrModal = (asset) => {
    setSelectedAssetForQr(asset);
    setQrModalOpen(true);
  };

  const openDivisionHistory = (asset) => {
    setSelectedAssetForHistory(asset);
    setHistoryModalOpen(true);
  };

  const handleCopySerial = (serial) => {
    if (!serial) return;
    navigator.clipboard.writeText(serial);
    setCopiedSerial(serial);
    setTimeout(() => setCopiedSerial(null), 2000);
  };

  const handlePrintSticker = () => {
    document.body.classList.add("asset-qr-printing");
    window.addEventListener("afterprint", () => document.body.classList.remove("asset-qr-printing"), { once: true });
    window.print();
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const updateFormField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const updateInventoryDetail = (field, value) => setForm((current) => ({
    ...current,
    inventory_details: { ...(current.inventory_details || {}), [field]: value },
  }));
  const isComputer = form.asset_class === "Equipment" && ["Computer", "Desktop", "Laptop"].includes(form.equipment_category);
  const isComputingDevice = isComputer || (form.asset_class === "Equipment" && form.equipment_category === "Server");
  const isFurniture = form.asset_class === "Furniture";
  const showIpAddress = isComputingDevice || ["Printer", "Photocopier", "Smart board", "Networking"].includes(form.equipment_category);
  const categoryFields = CATEGORY_FORM_FIELDS[form.equipment_category] || [];

  const handleSave = async () => {
    if (!form.asset_id.trim()) {
      setError("Asset ID (e.g. MoDE/FIN/001) is required.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const formData = new FormData();
      const fieldsToSave = editAsset ? EDITABLE_ASSET_FIELDS : Object.keys(form);
      fieldsToSave.forEach((key) => {
        if (form[key] !== null && form[key] !== undefined) {
          formData.append(key, typeof form[key] === "object" ? JSON.stringify(form[key]) : form[key]);
        }
      });
      formData.set("asset_id", form.asset_id.trim());

      if (!editAsset) {
        const compositeName = `${form.brand || ""} ${form.model || ""}`.trim() || form.equipment_name || "Device";
        formData.set("asset_name", compositeName);
        formData.set("category", form.equipment_category);
        formData.set("asset_class", form.asset_class);
        formData.set("status", form.operational_status);

        if (imageFile) {
          formData.append("image", imageFile);
        }
      }

      if (editAsset) {
        await AssetsAPI.update(editAsset.id, formData);
      } else {
        await AssetsAPI.create(formData);
      }

      await fetchAll();
      setModalOpen(false);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to save asset");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this asset?")) return;
    try {
      await AssetsAPI.delete(id);
      fetchAll();
    } catch (err) {
      alert("Failed to delete asset");
    }
  };

  const renderStatus = (status) => {
    const s = (status || "Available").toLowerCase();
    let classes = "";
    let dotClass = "";

    if (s.includes("in use")) {
      classes = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20";
      dotClass = "bg-emerald-500";
    } else if (s.includes("repair") || s.includes("broken") || s.includes("maintenance")) {
      classes = "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20";
      dotClass = "bg-rose-500";
    } else if (s.includes("unpack")) {
      classes = "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20";
      dotClass = "bg-amber-500";
    } else {
      classes = "bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20";
      dotClass = "bg-slate-500";
    }

    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${classes}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
        {status || "In use"}
      </span>
    );
  };

  const renderCondition = (cond) => {
    const c = (cond || "").toLowerCase();
    let colorClass = "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
    if (c.includes("very good")) {
      colorClass = "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
    } else if (c.includes("good")) {
      colorClass = "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300";
    } else if (c.includes("bad")) {
      colorClass = "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
    }
    return (
      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${colorClass}`}>
        {cond || "-"}
      </span>
    );
  };

  if (loading && !data.assets?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="font-semibold text-sm">Loading Asset Registry...</p>
      </div>
    );
  }

  const { stats = {}, assets = [], activities = [] } = data;
  const formTypeOptions = [...new Set([
    ...(ASSET_CLASS_TYPES[form.asset_class] || []),
    ...assets
      .filter((asset) => resolveAssetClass(asset) === form.asset_class)
      .map(resolveAssetType),
    form.equipment_category,
  ].filter(Boolean))].sort();

  // Filter logic
  const filteredAssets = assets.filter((asset) => {
    // Division filter
    if (selectedDivision !== "All" && (asset.division || "Unassigned") !== selectedDivision) {
      return false;
    }
    // Category filter
    if (selectedCategory !== "All" && resolveAssetClass(asset) !== selectedCategory) return false;
    if (selectedType !== "All" && resolveAssetType(asset) !== selectedType) return false;
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = (asset.asset_id || "").toLowerCase().includes(q);
      const matchTag = (asset.asset_tag_number || "").toLowerCase().includes(q);
      const matchSerial = (asset.serial_id || "").toLowerCase().includes(q);
      const matchName = (asset.asset_name || "").toLowerCase().includes(q);
      const matchEquip = (asset.equipment_name || "").toLowerCase().includes(q);
      const matchBrand = (asset.brand || "").toLowerCase().includes(q);
      const matchModel = (asset.model || "").toLowerCase().includes(q);
      const matchOfficer = (asset.assigned_officer || "").toLowerCase().includes(q);
      const matchRemarks = (asset.remarks || "").toLowerCase().includes(q);
      return (
        matchId ||
        matchTag ||
        matchSerial ||
        matchName ||
        matchEquip ||
        matchBrand ||
        matchModel ||
        matchOfficer ||
        matchRemarks
      );
    }
    return true;
  });
  const assetClassOptions = [...new Set([
    ...ASSET_CLASSES,
    ...assets.map(resolveAssetClass).filter(Boolean),
  ])].sort();
  const databaseDivisions = [...new Set(assets.map((asset) => asset.division).filter(Boolean))].sort();
  const divisionFilterOptions = [
    ...(assets.some((asset) => !asset.division) ? ["Unassigned"] : []),
    ...databaseDivisions,
  ].sort();
  const assetFormClassOptions = assetClassOptions;
  const assetListAssets = filteredAssets.filter((asset) => {
    if (assetListDivision !== "All" && (asset.division || "Unassigned") !== assetListDivision) return false;
    if (assetListClass !== "All" && resolveAssetClass(asset) !== assetListClass) return false;
    if (assetListType !== "All" && resolveAssetType(asset) !== assetListType) return false;
    const query = assetListSearch.trim().toLowerCase();
    return !query || [
      asset.asset_id,
      asset.asset_tag_number,
      asset.asset_name,
      asset.equipment_name,
      resolveAssetClass(asset),
      resolveAssetType(asset),
    ].some((value) => String(value ?? "").toLowerCase().includes(query));
  });
  const selectedRegisterAsset = assetListAssets.find((asset) => asset.id === selectedRegisterAssetId) || null;
  const displayedAssets = selectedRegisterAsset
    ? [selectedRegisterAsset]
    : assetListAssets.slice(0, visibleAssetCount);
  const assetListTypeOptions = [...new Set([
    ...(assetListClass === "All"
      ? ALL_ASSET_TYPES
      : ASSET_CLASS_TYPES[assetListClass] || []),
    ...filteredAssets
    .filter((asset) => (assetListClass === "All" || resolveAssetClass(asset) === assetListClass)
      && (assetListDivision === "All" || (asset.division || "Unassigned") === assetListDivision))
    .map(resolveAssetType)
    .filter(Boolean),
  ])].sort();

  const categoryCounts = assets.reduce((counts, asset) => {
    const category = resolveAssetClass(asset);
    counts[category] = (counts[category] || 0) + 1;
    return counts;
  }, {});
  const typeOptions = [...new Set([
    ...(selectedCategory === "All"
      ? ALL_ASSET_TYPES
      : ASSET_CLASS_TYPES[selectedCategory] || []),
    ...assets
    .filter((asset) => (selectedCategory === "All" || resolveAssetClass(asset) === selectedCategory)
      && (selectedDivision === "All" || (asset.division || "Unassigned") === selectedDivision))
    .map(resolveAssetType)
    .filter(Boolean),
  ])].sort();
  const divisionOptions = ["All", ...divisionFilterOptions];

  const selectedAssets = assets.filter((asset) => selectedAssetIds.includes(asset.id));
  const deepLinkAssetId = new URLSearchParams(window.location.search).get("asset");
  const detailAsset = selectedAsset
    ? assets.find((asset) => asset.id === selectedAsset.id) || selectedAsset
    : assets.find((asset) => asset.asset_id === deepLinkAssetId) || null;

  return (
    <div className="asset-register">
      {surveyOpen && (
        <AssetSurveyPage
          assets={assets}
          onBack={() => setSurveyOpen(false)}
          onCompleted={fetchAll}
        />
      )}
      {!surveyOpen && detailAsset && (
        <AssetDetailsPage
          asset={detailAsset}
          onBack={closeAssetDetails}
          onEdit={() => { setSelectedAsset(null); openEdit(detailAsset); }}
          onPrintQr={() => openQrModal(detailAsset)}
        />
      )}
      <div className={surveyOpen || detailAsset ? "hidden" : "space-y-6"}>
      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] rounded-2xl p-5 flex flex-col relative overflow-hidden shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Database className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400 px-2.5 py-1 rounded-lg">
              Total Assets
            </span>
          </div>
          <h3 className="text-3xl font-extrabold text-[var(--text-main)]">
            {stats.totalAssets || assets.length}
          </h3>
          <p className="text-xs font-medium text-[var(--text-muted)] mt-1">
            Registered Ministry Assets
          </p>
        </div>

        <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] rounded-2xl p-5 flex flex-col relative overflow-hidden shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400 px-2.5 py-1 rounded-lg">
              Operational
            </span>
          </div>
          <h3 className="text-3xl font-extrabold text-[var(--text-main)]">
            {stats.inUse || 0}
          </h3>
          <p className="text-xs font-medium text-[var(--text-muted)] mt-1">
            Currently In Use
          </p>
        </div>

        <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] rounded-2xl p-5 flex flex-col relative overflow-hidden shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400 px-2.5 py-1 rounded-lg">
              Attention
            </span>
          </div>
          <h3 className="text-3xl font-extrabold text-[var(--text-main)]">
            {stats.inMaintenance || 0}
          </h3>
          <p className="text-xs font-medium text-[var(--text-muted)] mt-1">
            Repair / Broken / Faulty
          </p>
        </div>

        <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] rounded-2xl p-5 flex flex-col relative overflow-hidden shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <QrCode className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-purple-600 bg-purple-50 dark:bg-purple-500/10 dark:text-purple-400 px-2.5 py-1 rounded-lg">
              QR Tagged
            </span>
          </div>
          <h3 className="text-3xl font-extrabold text-[var(--text-main)]">
            {assets.filter((a) => a.qr_code_path).length}
          </h3>
          <p className="text-xs font-medium text-[var(--text-muted)] mt-1">
            QR Stickers Generated
          </p>
        </div>
      </div>

      {/* Main Container */}
      <div className="space-y-4">
        {/* Header and Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-panel)] border border-[var(--border-main)] p-4 rounded-2xl">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
              Ministry Asset Register & QR Codes
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Official inventory of the Ministry of Digital Economy (MoDE). Showing{" "}
              <strong className="text-[var(--text-main)]">{filteredAssets.length}</strong> of {assets.length} assets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openSurvey}
              className="flex items-center gap-2 rounded-xl border border-[var(--border-main)] px-4 py-2 text-sm font-semibold text-[var(--text-main)] hover:border-indigo-400"
            >
              <ClipboardCheck className="h-4 w-4" /> Board of Survey
            </button>
            {selectedAssets.length > 0 && (
              <button
                onClick={() => setBatchQrModalOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white"
              >
                <Printer className="h-4 w-4" /> Print {selectedAssets.length} QR labels
              </button>
            )}
            <button
              onClick={openCreate}
              className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold px-4 py-2 rounded-xl transition-all shadow-md text-sm"
            >
              <Plus className="w-4 h-4" /> Add Asset
            </button>
          </div>
        </div>

        <section aria-label="Asset categories" className="flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            aria-pressed={selectedCategory === "All"}
            onClick={() => {
              setSelectedCategory("All");
              setSelectedType("All");
            }}
            className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors ${selectedCategory === "All" ? "border-indigo-500 bg-indigo-500/10 text-indigo-600" : "border-[var(--border-main)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:border-indigo-300"}`}
          >
            <Database className="h-5 w-5" />
            <span className="text-xs font-semibold">All assets</span>
            <span className="text-[11px]">{assets.length}</span>
          </button>
          {assetClassOptions.map((assetClass) => {
            const Icon = CATEGORY_ICONS[assetClass] || Database;
            return (
              <button
                type="button"
                key={assetClass}
                aria-pressed={selectedCategory === assetClass}
                onClick={() => {
                  setSelectedCategory(assetClass);
                  setSelectedType("All");
                }}
                className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors ${selectedCategory === assetClass ? "border-indigo-500 bg-indigo-500/10 text-indigo-600" : "border-[var(--border-main)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:border-indigo-300"}`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-xs font-semibold">{assetClass}</span>
                <span className="text-[11px]">{categoryCounts[assetClass] || 0}</span>
              </button>
            );
          })}
        </section>

        {/* Filter Toolbar */}
        <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] p-4 rounded-2xl flex flex-wrap items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Asset ID, Serial No, Tag, Officer, Model..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-xl pl-9 pr-4 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Division Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Division:</span>
            <select
              value={selectedDivision}
              onChange={(e) => {
                setSelectedDivision(e.target.value);
                setSelectedType("All");
              }}
              className="bg-[var(--bg-soft)] border border-[var(--border-main)] text-xs text-[var(--text-main)] rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-indigo-500"
            >
              {divisionOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Asset class filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Class:</span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedType("All");
              }}
              className="bg-[var(--bg-soft)] border border-[var(--border-main)] text-xs text-[var(--text-main)] rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-indigo-500"
            >
              {["All", ...assetClassOptions].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Type:</span>
            <select
              value={selectedType}
              onChange={(event) => setSelectedType(event.target.value)}
              className="bg-[var(--bg-soft)] border border-[var(--border-main)] text-xs text-[var(--text-main)] rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All types</option>
              {typeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>

          {(selectedDivision !== "All" || selectedCategory !== "All" || selectedType !== "All" || searchQuery) && (
            <button
              onClick={() => {
                setSelectedDivision("All");
                setSelectedCategory("All");
                setSelectedType("All");
                setSearchQuery("");
                setAssetListSearch("");
                setAssetListClass("All");
                setAssetListType("All");
                setAssetListDivision("All");
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 px-2 py-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Table Area */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
          <aside className="space-y-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-4 lg:sticky lg:top-4">
            <div>
              <h3 className="font-bold text-[var(--text-main)]">Assets</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{assetListAssets.length} matching assets</p>
            </div>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={assetListSearch}
                onChange={(event) => {
                  setAssetListSearch(event.target.value);
                  setVisibleAssetCount(ASSET_PAGE_SIZE);
                }}
                placeholder="Search asset number..."
                aria-label="Search assets by number, class, or type"
                className="w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] py-2 pl-9 pr-3 text-sm text-[var(--text-main)]"
              />
            </label>
            <label className="block text-xs font-semibold text-[var(--text-muted)]">
              Division
              <select
                value={assetListDivision}
                onChange={(event) => {
                  setAssetListDivision(event.target.value);
                  setVisibleAssetCount(ASSET_PAGE_SIZE);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
              >
                <option value="All">All divisions</option>
                {divisionFilterOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-[var(--text-muted)]">
              Asset class
              <select
                value={assetListClass}
                onChange={(event) => {
                  setAssetListClass(event.target.value);
                  setVisibleAssetCount(ASSET_PAGE_SIZE);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
              >
                <option value="All">All classes</option>
                {assetClassOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-[var(--text-muted)]">
              Asset type
              <select
                value={assetListType}
                onChange={(event) => {
                  setAssetListType(event.target.value);
                  setVisibleAssetCount(ASSET_PAGE_SIZE);
                }}
                className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
              >
                <option value="All">All types</option>
                {assetListTypeOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <div className="max-h-[60vh] space-y-2 overflow-y-auto">
              {assetListAssets.slice(0, visibleAssetCount).map((asset) => {
                const selected = asset.id === selectedRegisterAssetId;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setSelectedRegisterAssetId(selected ? null : asset.id)}
                    aria-pressed={selected}
                    className={`w-full rounded-xl border p-3 text-left ${selected ? "border-indigo-500 bg-indigo-500/10" : "border-[var(--border-main)] hover:border-indigo-300"}`}
                  >
                    <span className="block truncate text-sm font-bold text-[var(--text-main)]">{asset.asset_id || `#AST-${asset.id}`}</span>
                    <span className="mt-1 block truncate text-xs text-[var(--text-muted)]">{asset.equipment_name || asset.asset_name || "Asset"}</span>
                    <span className="mt-1 block truncate text-[10px] text-[var(--text-muted)]">{resolveAssetClass(asset)} · {resolveAssetType(asset)}</span>
                  </button>
                );
              })}
              {assetListAssets.length === 0 && (
                <p className="py-4 text-center text-sm text-[var(--text-muted)]">No matching assets found.</p>
              )}
            </div>
            {visibleAssetCount < assetListAssets.length && (
              <button
                type="button"
                onClick={() => setVisibleAssetCount((count) => count + ASSET_PAGE_SIZE)}
                className="w-full rounded-lg border border-[var(--border-main)] px-3 py-2 text-sm font-semibold text-[var(--text-main)] hover:border-indigo-400"
              >
                Show more assets
              </button>
            )}
          </aside>
          <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-slate-600 uppercase tracking-wider font-bold text-[10px]">
                  <th className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all visible assets"
                      checked={displayedAssets.length > 0 && displayedAssets.every((asset) => selectedAssetIds.includes(asset.id))}
                      onChange={() => {
                        const visibleIds = displayedAssets.map((asset) => asset.id);
                        const allSelected = visibleIds.every((id) => selectedAssetIds.includes(id));
                        setSelectedAssetIds(allSelected
                          ? selectedAssetIds.filter((id) => !visibleIds.includes(id))
                          : [...new Set([...selectedAssetIds, ...visibleIds])]);
                      }}
                    />
                  </th>
                  <th className="px-4 py-3 text-center">QR Code</th>
                  <th className="px-4 py-3">Asset ID / Tag</th>
                  <th className="px-4 py-3">Asset / Model</th>
                  <th className="hidden px-4 py-3">Serial Number</th>
                  <th className="hidden px-4 py-3">Technical specifications</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="hidden px-4 py-3">Assigned Officer</th>
                  <th className="px-4 py-3 whitespace-nowrap">Condition</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {displayedAssets.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="bg-white px-5 py-12 text-center text-[var(--text-muted)]">
                      <Database className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p className="font-semibold">No assets found matching the criteria.</p>
                    </td>
                  </tr>
                ) : (
                  displayedAssets.map((asset) => {
                    const qrUrl = asset.qr_code_path
                      ? `${BASE_URL}/${asset.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(asset.updated_at || "")}`
                      : null;

                    return (
                      <tr
                        key={asset.id}
                        className="bg-white hover:bg-slate-50 transition-colors group"
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${asset.asset_id || asset.asset_name}`}
                            checked={selectedAssetIds.includes(asset.id)}
                            onChange={() => setSelectedAssetIds((current) => current.includes(asset.id)
                              ? current.filter((id) => id !== asset.id)
                              : [...current, asset.id])}
                          />
                        </td>
                        {/* QR Code Column */}
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {qrUrl ? (
                            <button
                              onClick={() => openQrModal(asset)}
                              className="relative inline-block group/qr p-1 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 hover:scale-105 transition-transform shadow-xs"
                              title="Click to view & print QR Sticker"
                            >
                              <img
                                src={qrUrl}
                                alt="QR Code"
                                className="w-10 h-10 object-contain rounded"
                              />
                              <div className="absolute inset-0 bg-indigo-600/10 opacity-0 group-hover/qr:opacity-100 rounded flex items-center justify-center transition-opacity">
                                <Printer className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300 drop-shadow" />
                              </div>
                            </button>
                          ) : (
                            <div className="w-10 h-10 rounded border border-dashed border-gray-300 flex items-center justify-center text-gray-400 mx-auto">
                              <QrCode className="w-4 h-4" />
                            </div>
                          )}
                        </td>

                        {/* Asset ID & Tag */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-bold text-[var(--text-main)] text-sm">
                            {asset.asset_id || `#AST-${asset.id}`}
                          </div>
                          {asset.asset_tag_number && asset.asset_tag_number !== "-" && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                              Tag: {asset.asset_tag_number}
                            </span>
                          )}
                        </td>

                        {/* Device / Model */}
                        <td className="px-4 py-3 max-w-[220px]">
                          <div className="font-semibold text-[var(--text-main)] truncate" title={asset.asset_name || asset.equipment_name}>
                            {asset.brand && asset.brand !== "-" ? `${asset.brand} ` : ""}
                            {asset.model && asset.model !== "-" ? asset.model : asset.equipment_name}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                            <span className="px-1.5 py-0.2 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-medium text-[10px]">
                              {asset.asset_class || resolveAssetClass(asset)}
                            </span>
                            <span>{asset.equipment_category || asset.category || resolveAssetType(asset)}</span>
                            {asset.equipment_name && (
                              <span className="truncate">{asset.equipment_name}</span>
                            )}
                          </div>
                        </td>

                        {/* Serial Number */}
                        <td className="hidden px-4 py-3 whitespace-nowrap">
                          {asset.serial_id && asset.serial_id !== "-" ? (
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-main)] bg-[var(--bg-soft)] px-2 py-1 rounded border border-[var(--border-main)]">
                              <span className="truncate max-w-[140px]" title={asset.serial_id}>
                                {asset.serial_id}
                              </span>
                              <button
                                onClick={() => handleCopySerial(asset.serial_id)}
                                className="text-[var(--text-muted)] hover:text-indigo-600 transition-colors"
                                title="Copy Serial"
                              >
                                {copiedSerial === asset.serial_id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)] italic text-[11px]">-</span>
                          )}
                        </td>

                        {/* Specs */}
                        <td className="hidden px-4 py-3 max-w-[240px]">
                          {asset.processor && asset.processor !== "-" ? (
                            <div className="space-y-0.5">
                              <div className="font-medium text-[var(--text-main)] truncate" title={asset.processor}>
                                {asset.processor}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-2">
                                {asset.ram && asset.ram !== "-" && <span>RAM: {asset.ram}</span>}
                                {asset.storage && asset.storage !== "-" && <span>HDD: {asset.storage}</span>}
                                {asset.operating_system && asset.operating_system !== "-" && (
                                  <span className="truncate">{asset.operating_system}</span>
                                )}
                              </div>
                              {asset.ip_address && asset.ip_address !== "-" && (
                                <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono">
                                  IP: {asset.ip_address}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)] text-[11px]">-</span>
                          )}
                        </td>

                        {/* Division */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {asset.division || "Unassigned"}
                          </span>
                        </td>

                        {/* Assigned Officer */}
                        <td className="hidden px-4 py-3">
                          {asset.assigned_officer && asset.assigned_officer !== "-" ? (
                            <div>
                              <div className="font-semibold text-[var(--text-main)]">
                                {asset.assigned_officer}
                              </div>
                              {asset.designation && asset.designation !== "-" && (
                                <div className="text-[10px] text-[var(--text-muted)]">
                                  {asset.designation}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)] italic text-xs">Unassigned</span>
                          )}
                        </td>

                        {/* Condition */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {renderCondition(asset.equipment_condition)}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {renderStatus(asset.operational_status || asset.status)}
                          {asset.remarks && asset.remarks !== "-" && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 max-w-[150px] truncate" title={asset.remarks}>
                              ⚠️ {asset.remarks}
                            </div>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openAssetDetails(asset)}
                              className="text-[var(--text-soft)] hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                              title="View full asset details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openDivisionHistory(asset)}
                              className="text-[var(--text-soft)] hover:text-amber-600 p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                              title="View Division History"
                            >
                              <History className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openQrModal(asset)}
                              className="text-[var(--text-soft)] hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                              title="Print QR Sticker"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEdit(asset)}
                              className="text-[var(--text-soft)] hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                              title="Edit Asset"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(asset.id)}
                              className="text-[var(--text-soft)] hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                              title="Delete Asset"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        {!selectedRegisterAsset && visibleAssetCount < assetListAssets.length && (
          <button
            type="button"
            onClick={() => setVisibleAssetCount((count) => count + ASSET_PAGE_SIZE)}
            className="mt-3 w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-panel)] px-4 py-3 text-sm font-semibold text-[var(--text-main)] hover:border-indigo-400"
          >
            Show more assets
          </button>
        )}
        </div>
      </div>
      </div>
      </div>
      <Modal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="Asset Division History"
      >
        {selectedAssetForHistory && (
          <div className="space-y-4">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/30 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                Current Division
              </p>
              <p className="mt-1 text-sm font-bold text-[var(--text-main)]">
                {selectedAssetForHistory.division || "Unassigned"}
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-main)]">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-soft)] text-[var(--text-muted)] uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-3 py-2">Previous Division</th>
                    <th className="px-3 py-2">New Division</th>
                    <th className="px-3 py-2">Changed At</th>
                    <th className="px-3 py-2">Changed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-main)]">
                  {(selectedAssetForHistory.division_history || []).length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-3 py-6 text-center text-[var(--text-muted)]">
                        No division changes have been recorded.
                      </td>
                    </tr>
                  ) : (
                    selectedAssetForHistory.division_history.map((change) => (
                      <tr key={change.id}>
                        <td className="px-3 py-3 text-[var(--text-main)]">
                          {change.previous_division || "Unassigned"}
                        </td>
                        <td className="px-3 py-3 font-semibold text-[var(--text-main)]">
                          {change.new_division || "Unassigned"}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-[var(--text-muted)]">
                          {new Date(change.changed_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-[var(--text-muted)]">
                          {change.changed_by_name || "System"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* QR Code Sticker Modal */}
      <Modal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Asset QR Code Sticker"
      >
        {selectedAssetForQr && (
          <div className="space-y-6">
            {/* Printable Sticker Box */}
            <div
              ref={printAreaRef}
              id="printable-sticker"
              className="asset-qr-print-area bg-white text-slate-900 border-2 border-slate-900 rounded-2xl p-6 shadow-md max-w-sm mx-auto flex flex-col items-center text-center relative"
            >
              {/* Header */}
              <div className="border-b border-slate-300 pb-3 w-full mb-3">
                <p className="text-[10px] font-black tracking-widest text-indigo-900 uppercase">
                  Democratic Socialist Republic of Sri Lanka
                </p>
                <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight">
                  Ministry of Digital Economy
                </h4>
                <p className="text-[11px] font-bold text-indigo-700 uppercase">
                  Official IT Asset Inventory Tag
                </p>
              </div>

              {/* QR Image */}
              <div className="p-2 border border-slate-200 rounded-xl bg-white shadow-xs my-1">
                {selectedAssetForQr.qr_code_path ? (
                  <img
                    src={`${BASE_URL}/${selectedAssetForQr.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(selectedAssetForQr.updated_at || "")}`}
                    alt="QR Code"
                    className="w-48 h-48 object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center bg-gray-100 text-gray-400">
                    No QR Generated
                  </div>
                )}
              </div>

              {/* Asset Identifiers */}
              <div className="w-full mt-3 space-y-1.5 text-left border-t border-slate-200 pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Asset ID:</span>
                  <span className="text-sm font-black text-indigo-950 font-mono">
                    {selectedAssetForQr.asset_id}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Serial No:</span>
                  <span className="text-xs font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                    {selectedAssetForQr.serial_id || "-"}
                  </span>
                </div>

                {selectedAssetForQr.asset_tag_number && (
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Asset Tag:</span>
                    <span className="text-xs font-semibold text-slate-800">
                      {selectedAssetForQr.asset_tag_number}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Division:</span>
                  <span className="text-xs font-bold text-slate-800">
                    {selectedAssetForQr.division || "MoDE"}
                  </span>
                </div>

                {(selectedAssetForQr.division_history || []).length > 0 && (
                  <div className="text-[10px] text-slate-600">
                    <span className="font-bold uppercase">Past divisions: </span>
                    {[...new Set(
                      selectedAssetForQr.division_history
                        .map((change) => change.previous_division)
                        .filter(Boolean)
                    )].join(" → ")}
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Assigned To:</span>
                  <span className="text-xs font-medium text-slate-800 truncate max-w-[160px]">
                    {selectedAssetForQr.assigned_officer || "Unassigned"}
                  </span>
                </div>

                {selectedAssetForQr.remarks && selectedAssetForQr.remarks !== "-" && (
                  <div className="text-[10px] text-amber-700 bg-amber-50 p-1.5 rounded mt-2 border border-amber-200">
                    <strong>Note:</strong> {selectedAssetForQr.remarks}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-2 border-t border-dashed border-slate-300 w-full text-[9px] text-slate-400 font-mono">
                Scan with any QR scanner to verify authentication
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <button
                onClick={handlePrintSticker}
                className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition-all shadow-md text-sm"
              >
                <Printer className="w-4 h-4" /> Print QR Label Sticker
              </button>

              {selectedAssetForQr.qr_code_path && (
                <a
                  href={`${BASE_URL}/${selectedAssetForQr.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(selectedAssetForQr.updated_at || "")}`}
                  download={`QR_${selectedAssetForQr.asset_id.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-[var(--bg-soft)] border border-[var(--border-main)] hover:bg-[var(--bg-panel)] font-bold rounded-xl text-xs transition-colors text-[var(--text-main)]"
                >
                  <Download className="w-4 h-4" /> Download PNG
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={batchQrModalOpen}
        onClose={() => setBatchQrModalOpen(false)}
        title={`Print ${selectedAssets.length} asset QR labels`}
        wide
      >
        <div className="space-y-4">
          <div className="asset-qr-print-area asset-qr-batch-area grid grid-cols-2 gap-3 sm:grid-cols-3">
            {selectedAssets.map((asset) => (
              <article key={asset.id} className="flex flex-col items-center rounded-xl border-2 border-slate-800 bg-white p-3 text-center text-slate-900">
                <p className="text-[9px] font-black uppercase tracking-wider text-indigo-900">Ministry of Digital Economy</p>
                <p className="mt-1 text-[10px] font-bold text-indigo-700">Official Asset Inventory</p>
                {asset.qr_code_path ? (
                  <img
                    src={`${BASE_URL}/${asset.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(asset.updated_at || "")}`}
                    alt={`QR code for ${asset.asset_id}`}
                    className="my-2 h-28 w-28 object-contain"
                  />
                ) : <div className="my-2 flex h-28 w-28 items-center justify-center bg-slate-100 text-xs">No QR</div>}
                <p className="break-all font-mono text-xs font-black">{asset.asset_id}</p>
                <p className="mt-1 text-[10px]">{asset.equipment_name || asset.asset_name || asset.equipment_category}</p>
                <p className="text-[9px] text-slate-600">{asset.serial_id || "No serial"} · {asset.division || "Unassigned"}</p>
              </article>
            ))}
          </div>
          <button onClick={handlePrintSticker} className="print:hidden inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white">
            <Printer className="h-4 w-4" /> Print selected labels
          </button>
        </div>
      </Modal>

      {/* Add / Edit Asset Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editAsset ? "Edit Asset Register" : "Add New Asset to Ministry Register"}
        wide={true}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Primary Identifiers */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Asset ID *
              </label>
              <input
                type="text"
                required
                value={form.asset_id}
                onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
                placeholder="e.g. MoDE/FIN/001"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Serial Number
              </label>
              <input
                type="text"
                value={form.serial_id}
                onChange={(e) => setForm({ ...form, serial_id: e.target.value })}
                placeholder="e.g. 1LWFPG3"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Asset Tag Number
              </label>
              <input
                type="text"
                value={form.asset_tag_number}
                onChange={(e) => setForm({ ...form, asset_tag_number: e.target.value })}
                placeholder="e.g. FIN/001"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Asset Class
              </label>
              <select
                value={form.asset_class}
                onChange={(event) => {
                  const assetClass = event.target.value;
                  const firstType = ASSET_CLASS_TYPES[assetClass]?.[0]
                    || assets.filter((asset) => resolveAssetClass(asset) === assetClass)
                      .map(resolveAssetType).find(Boolean)
                    || "";
                  setForm((current) => ({
                    ...current,
                    asset_class: assetClass,
                    equipment_category: firstType,
                    equipment_name: current.equipment_name === current.equipment_category || current.equipment_name === "Laptop computer"
                      ? firstType
                      : current.equipment_name,
                  }));
                }}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              >
                {assetFormClassOptions.map((assetClass) => <option key={assetClass} value={assetClass}>{assetClass}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Asset Type / Item
              </label>
              <select
                value={form.equipment_category}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  equipment_category: event.target.value,
                  equipment_name: current.equipment_name === current.equipment_category || current.equipment_name === "Laptop computer"
                    ? event.target.value
                    : current.equipment_name,
                }))}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              >
                {formTypeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Asset Name / Description
              </label>
              <input
                type="text"
                value={form.equipment_name}
                onChange={(e) => setForm({ ...form, equipment_name: e.target.value })}
                placeholder="e.g. Dell Latitude 3520 or dining spoon"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Brand / Manufacturer
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g. Dell / HP / Canon"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Model
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="e.g. Dell latitude 3520"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            {isComputingDevice && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                    Processor
                  </label>
                  <input
                    type="text"
                    value={form.processor}
                    onChange={(e) => setForm({ ...form, processor: e.target.value })}
                    placeholder="e.g. Intel core i5"
                    className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                    RAM & Storage
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={form.ram}
                      onChange={(e) => setForm({ ...form, ram: e.target.value })}
                      placeholder="8gb"
                      className="bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={form.storage}
                      onChange={(e) => setForm({ ...form, storage: e.target.value })}
                      placeholder="256gb"
                      className="bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                    Operating System
                  </label>
                  <input
                    type="text"
                    value={form.operating_system}
                    onChange={(e) => setForm({ ...form, operating_system: e.target.value })}
                    placeholder="e.g. Windows 11 pro"
                    className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </>
            )}

            {showIpAddress && (
              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                  IP Address (if applicable)
                </label>
                <input
                  type="text"
                  value={form.ip_address}
                  onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
                  placeholder="e.g. 10.81.14.29"
                  className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {/* Division & Custody */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Division / Unit
              </label>
              <select
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              >
                <option value="">Unassigned</option>
                {form.division && !databaseDivisions.includes(form.division) && (
                  <option value={form.division}>{form.division}</option>
                )}
                {databaseDivisions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Assigned Officer
              </label>
              <input
                type="text"
                value={form.assigned_officer}
                onChange={(e) => setForm({ ...form, assigned_officer: e.target.value })}
                placeholder="e.g. A R C Silva"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Designation
              </label>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="e.g. DO / MSO / Director"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Status & Condition */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Equipment Condition
              </label>
              <select
                value={form.equipment_condition}
                onChange={(e) => setForm({ ...form, equipment_condition: e.target.value })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              >
                <option value="Good">Good</option>
                <option value="Very good">Very good</option>
                <option value="Bad">Bad</option>
                <option value="Unknown">Unknown</option>
                <option value="Not use">Not use</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Operational Status
              </label>
              <select
                value={form.operational_status}
                onChange={(e) => setForm({ ...form, operational_status: e.target.value })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              >
                <option value="In use">In use</option>
                <option value="Repair">Repair</option>
                <option value="Broken">Broken</option>
                <option value="Unpack">Unpack</option>
                <option value="No use">No use</option>
                <option value="Sale">Sale</option>
                <option value="Destroy">Destroy</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">
                Remarks
              </label>
              <input
                type="text"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="e.g. Laptop charger is faulty"
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">Purchase / transfer date</label>
              <input type="date" value={form.purchase_date} onChange={(e) => updateFormField("purchase_date", e.target.value)} className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">Purchased / transferred from</label>
              <input value={form.purchased_from} onChange={(e) => updateFormField("purchased_from", e.target.value)} className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">Premises / store</label>
              <input value={form.premises} onChange={(e) => updateFormField("premises", e.target.value)} className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">Maintained by</label>
              <input value={form.maintained_by} onChange={(e) => updateFormField("maintained_by", e.target.value)} className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)]" />
            </div>
            {isComputer && (
              <div className="md:col-span-3 rounded-xl border border-[var(--border-main)] p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-main)]">Computer components</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["floppy_disk", "Floppy disk"],
                    ["cd_rom", "CD-ROM"],
                    ["sound_card", "Sound card"],
                    ["tv_card", "TV card (separate)"],
                    ["network_card", "Network card"],
                    ["modem_internal", "Modem - internal"],
                    ["modem_external", "Modem - external"],
                    ["vga_card", "VGA card"],
                    ["speaker_internal", "Speaker - internal"],
                    ["speaker_external", "Speaker - external"],
                    ["microphone_internal", "Microphone - internal"],
                    ["microphone_external", "Microphone - external"],
                  ].map(([field, label]) => (
                    <label key={field} className="flex items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                      {label}
                      <select value={form.inventory_details?.[field] ?? "No"} onChange={(e) => updateInventoryDetail(field, e.target.value)} className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-2 py-1.5 text-[var(--text-main)]">
                        <option>Yes</option><option>No</option>
                      </select>
                    </label>
                  ))}
                  {[
                    ["keyboard", "Keyboard"],
                    ["mouse", "Mouse"],
                    ["scanner", "Scanner"],
                    ["monitor", "Monitor"],
                  ].map(([field, label]) => (
                    <label key={field} className="text-xs text-[var(--text-muted)]">
                      {label}
                      <input value={form.inventory_details?.[field] || ""} onChange={(e) => updateInventoryDetail(field, e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-2.5 py-2 text-[var(--text-main)]" />
                    </label>
                  ))}
                </div>
              </div>
            )}
            {isFurniture && (
              <>
                {[
                  ["manufacturer", "Manufacturer"],
                  ["material", "Material"],
                  ["asset_size", "Size"],
                  ["color", "Colour"],
                  ["shape", "Shape"],
                  ["total_cost", "Total cost"],
                  ["warranty", "Warranty"],
                ].map(([field, label]) => (
                  <label key={field} className="text-xs font-bold text-[var(--text-muted)]">
                    {label}
                    <input type={field === "total_cost" ? "number" : "text"} step={field === "total_cost" ? "0.01" : undefined} value={form[field]} onChange={(e) => updateFormField(field, e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]" />
                  </label>
                ))}
              </>
            )}
            {categoryFields.length > 0 && (
              <section className="md:col-span-3 rounded-xl border border-[var(--border-main)] p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-main)]">
                  {form.equipment_category} specifications
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {categoryFields.map((field) => (
                    <label key={field.name} className="text-xs font-semibold text-[var(--text-muted)]">
                      {field.label}
                      {field.options ? (
                        <select
                          value={form.inventory_details?.[field.name] ?? ""}
                          onChange={(event) => updateInventoryDetail(field.name, event.target.value)}
                          className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]"
                        >
                          <option value="">Select</option>
                          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      ) : (
                        <input
                          type={field.type || "text"}
                          min={field.type === "number" ? "0" : undefined}
                          value={form.inventory_details?.[field.name] ?? ""}
                          onChange={(event) => updateInventoryDetail(field.name, event.target.value)}
                          className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]"
                        />
                      )}
                    </label>
                  ))}
                </div>
              </section>
            )}
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1 uppercase tracking-wider">Other information</label>
              <textarea rows="3" value={form.other_info} onChange={(e) => updateFormField("other_info", e.target.value)} className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-3 py-2 text-xs text-[var(--text-main)]" />
            </div>
          </div>

          {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full mt-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold py-2.5 rounded-xl transition-all shadow-md disabled:opacity-50 text-sm"
          >
            {saving ? "Saving & Generating QR Code..." : editAsset ? "Save Changes" : "Register Asset & Generate QR"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
export default AssetsPage;
