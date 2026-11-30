import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Store,
  Check,
  AlertCircle,
  MapPin,
  Upload,
  Camera,
  UserCheck,
  ArrowRight,
  ArrowLeft,
  Edit3,
  Building2,
  Sparkles,
  FileText,
  ExternalLink,
  ShieldCheck,
  Phone,
  Clock,
  Compass,
  RefreshCw,
  Mail,
  CheckCircle2,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Button } from '../../../components/ui/Button';
import { ShopLocationPicker } from '../../../components/shop/ShopLocationPicker';
import { reverseGeocodeAddress } from '../../../utils/geocoding';
import { useAuth } from '../../../context/AuthContext';
import { authService } from '../../../services/authService';
import { getApiErrorMessage } from '../../../utils/errors';
import {
  SHOP_CATEGORIES,
  SHOP_CATEGORY_LABELS,
  type ShopCategory,
  type CreateShopPayload,
} from '../../../types/shop.types';

interface CreateOutletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateShopPayload) => Promise<boolean>;
  loading?: boolean;
}

export const CreateOutletModal: React.FC<CreateOutletModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loading = false,
}) => {
  const { user } = useAuth();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Wizard Step: 1 = Store & Location, 2 = Owner & KYC, 3 = Verification
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // STEP 1: Store Information
  const [shopName, setShopName] = useState('');
  const [shopPhoto, setShopPhoto] = useState<string>('');
  const [category, setCategory] = useState<ShopCategory>('GROCERY');
  const [phone, setPhone] = useState(user?.phone || '');
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('21:00');
  const [description, setDescription] = useState('');

  // STEP 1: Store Address & Map Location (Mandatory by Owner)
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);

  // STEP 2: Owner Details
  const [ownerName, setOwnerName] = useState(user?.fullName || '');
  const [ownerPhoto, setOwnerPhoto] = useState<string>('');
  const [email, setEmail] = useState(user?.email || '');

  // STEP 2: Email OTP Verification State
  const initialEmailVerified = Boolean(
    user?.email && user?.emailVerified && user.email.toLowerCase() === (user?.email || '').toLowerCase()
  );
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(initialEmailVerified);
  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [registrationOtp, setRegistrationOtp] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [otpCooldown, setOtpCooldown] = useState<number>(0);
  const [otpSuccessMessage, setOtpSuccessMessage] = useState<string | null>(
    initialEmailVerified ? 'Email address verified with your active account.' : null
  );
  const [otpErrorMessage, setOtpErrorMessage] = useState<string | null>(null);

  // Success Confirmation State upon final submission
  const [submissionComplete, setSubmissionComplete] = useState<boolean>(false);
  const [submittedShopName, setSubmittedShopName] = useState<string>('');

  // 60-second OTP resend cooldown timer
  useEffect(() => {
    let timer: any = null;
    if (otpCooldown > 0) {
      timer = setInterval(() => {
        setOtpCooldown((c) => (c > 1 ? c - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [otpCooldown]);

  // STEP 2: KYC Details (Mandatory)
  const [aadhaarNumber, setAadhaarNumber] = useState<string>('');
  const [aadhaarImage, setAadhaarImage] = useState<string>('');
  const [panNumber, setPanNumber] = useState<string>('');
  const [panImage, setPanImage] = useState<string>('');

  // Validation & Error Handling
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  // Clear a specific field error when user updates it
  const clearFieldError = (fieldName: string) => {
    if (fieldErrors[fieldName]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
    setError(null);
  };

  // Dispatch 6-digit registration OTP to owner email
  const handleSendRegistrationOtp = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your owner contact email address.');
      setFieldErrors((prev) => ({ ...prev, email: 'Email address is required for verification' }));
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      setFieldErrors((prev) => ({ ...prev, email: 'Invalid email address format' }));
      return;
    }

    setIsSendingOtp(true);
    setOtpErrorMessage(null);
    setError(null);
    try {
      const resp = await authService.sendRegistrationOtp({ email: cleanEmail });
      setOtpSent(true);
      setOtpCooldown(resp.cooldownSeconds || 60);
      setOtpSuccessMessage(`Verification code sent to ${resp.maskedEmail || cleanEmail}. Please check your inbox.`);
    } catch (err: any) {
      const msg = getApiErrorMessage(err, 'Failed to dispatch verification code. Please check your email and try again.');
      setOtpErrorMessage(msg);
      setError(msg);
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Verify entered 6-digit OTP
  const handleVerifyRegistrationOtp = async () => {
    const cleanEmail = email.trim();
    const cleanOtp = registrationOtp.trim();
    if (!cleanOtp || cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      setOtpErrorMessage('Please enter the complete 6-digit verification code.');
      return;
    }

    setIsVerifyingOtp(true);
    setOtpErrorMessage(null);
    setError(null);
    try {
      await authService.verifyOtp({
        email: cleanEmail,
        otp: cleanOtp,
        purpose: 'SHOP_REGISTRATION',
      });
      setIsEmailVerified(true);
      setOtpSent(false);
      setRegistrationOtp('');
      setOtpSuccessMessage('✓ Email verified successfully! You may now complete KYC document uploads.');
      clearFieldError('email');
    } catch (err: any) {
      const msg = getApiErrorMessage(err, 'Invalid or expired verification code. Please verify and try again.');
      setOtpErrorMessage(msg);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Format Aadhaar: 12 digits grouped into 4s (XXXX XXXX XXXX)
  const formatAadhaar = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 12);
    const parts = [];
    for (let i = 0; i < digits.length; i += 4) {
      parts.push(digits.slice(i, i + 4));
    }
    return parts.join(' ');
  };

  // Format PAN: 10 alphanumeric characters in uppercase (no spaces)
  const formatPan = (val: string) => {
    return val.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase();
  };

  // Check if string is PDF data URL or ends with .pdf
  const isPdfDocument = (url?: string) => {
    if (!url) return false;
    return url.startsWith('data:application/pdf') || url.toLowerCase().includes('.pdf');
  };

  // Image compressor to base64
  const handlePhotoUpload = (file: File, setter: (val: string) => void, maxDimension = 900) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image file is too large. Please select an image under 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setter(canvas.toDataURL('image/jpeg', 0.82));
        } else {
          setter(e.target?.result as string);
        }
        setError(null);
      };
      img.onerror = () => {
        setError('Failed to process image file. Please try another file.');
      };
    };
    reader.readAsDataURL(file);
  };

  // Document uploader: Handles BOTH Images (JPEG, PNG, WebP) AND PDF files
  const handleDocumentUpload = (file: File, setter: (val: string) => void, docLabel: string, fieldKey: string) => {
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImage && !isPdf) {
      setError(`${docLabel} must be an image (JPEG, PNG, WebP) or a PDF document.`);
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: 'Invalid format. Upload JPG, PNG, or PDF.' }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError(`${docLabel} file size must be under 5MB.`);
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: 'File size exceeds 5MB limit.' }));
      return;
    }

    // PDF processing
    if (isPdf) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setter(e.target?.result as string);
        clearFieldError(fieldKey);
      };
      reader.onerror = () => {
        setError(`Failed to read ${docLabel} PDF file.`);
      };
      reader.readAsDataURL(file);
      return;
    }

    // Image processing
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDimension = 900;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setter(canvas.toDataURL('image/jpeg', 0.80));
        } else {
          setter(e.target?.result as string);
        }
        clearFieldError(fieldKey);
      };
      img.onerror = () => {
        setError(`Failed to process ${docLabel} image.`);
      };
    };
    reader.readAsDataURL(file);
  };

  // Detect live GPS location AND automatically reverse-geocode to locate live address & city
  const handleDetectLiveLocationAndAddress = async () => {
    setIsLocating(true);
    setLocationStatus('Acquiring high-accuracy GPS coordinates...');
    setError(null);

    let lat: number | null = null;
    let lng: number | null = null;

    try {
      // 1. Check if running inside Capacitor Native App (Android / iOS)
      if (Capacitor.isNativePlatform()) {
        try {
          let perm = await Geolocation.checkPermissions();
          if (perm.location !== 'granted') {
            perm = await Geolocation.requestPermissions();
            if (perm.location !== 'granted') {
              setIsLocating(false);
              setLocationStatus('Location permission denied. Please allow GPS permission in device settings.');
              return;
            }
          }

          const position = await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 30000,
          });
          lat = position.coords.latitude;
          lng = position.coords.longitude;
        } catch {
          // If Capacitor plugin fails, fall back to browser geolocation
        }
      }

      // 2. Web browser fallback
      if (lat === null || lng === null) {
        if (!navigator.geolocation) {
          setIsLocating(false);
          setLocationStatus('Geolocation is not supported by your browser or device.');
          return;
        }

        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 30000,
          });
        });
        lat = position.coords.latitude;
        lng = position.coords.longitude;
      }

      if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
        throw new Error('Could not retrieve valid GPS coordinates.');
      }

      const latStr = lat.toFixed(6);
      const lngStr = lng.toFixed(6);
      setLatitude(latStr);
      setLongitude(lngStr);
      clearFieldError('location');

      // 3. Automatically resolve live street address and city
      setLocationStatus(`GPS Pinned (${latStr}, ${lngStr}). Locating live address...`);

      const geoResult = await reverseGeocodeAddress(lat, lng);
      if (geoResult) {
        if (geoResult.city) {
          setCity(geoResult.city);
          clearFieldError('city');
        }
        if (geoResult.streetAddress) {
          setAddress(geoResult.streetAddress);
          clearFieldError('address');
        }
        const fullDesc = [geoResult.streetAddress, geoResult.city].filter(Boolean).join(', ');
        setLocationStatus(`Live address located: ${fullDesc}`);
      } else {
        setLocationStatus(`GPS Pinned: (${latStr}, ${lngStr})`);
      }
    } catch (err: any) {
      let errMsg = 'Could not acquire GPS location. Please drag the pin on the map.';
      if (err?.code === 1 || err?.message?.toLowerCase().includes('denied')) {
        errMsg = 'Location permission was denied. Please allow location access or drag the pin on map.';
      } else if (err?.message) {
        errMsg = err.message;
      }
      setLocationStatus(errMsg);
    } finally {
      setIsLocating(false);
    }
  };

  // Fetch / update address from the currently pinned map location
  const handleFetchAddressFromPinnedLocation = async () => {
    if (!latitude || !longitude) {
      setLocationStatus('Please set a pin on the map first.');
      return;
    }
    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (isNaN(latNum) || isNaN(lngNum)) return;

    setIsLocating(true);
    setLocationStatus('Locating street address from pinned map position...');
    try {
      const geoResult = await reverseGeocodeAddress(latNum, lngNum);
      if (geoResult) {
        if (geoResult.city) {
          setCity(geoResult.city);
          clearFieldError('city');
        }
        if (geoResult.streetAddress) {
          setAddress(geoResult.streetAddress);
          clearFieldError('address');
        }
        const fullDesc = [geoResult.streetAddress, geoResult.city].filter(Boolean).join(', ');
        setLocationStatus(`Address updated from map: ${fullDesc}`);
      } else {
        setLocationStatus(`Location pinned (${latNum.toFixed(6)}, ${lngNum.toFixed(6)})`);
      }
    } catch {
      setLocationStatus('Could not resolve address. Please type address manually.');
    } finally {
      setIsLocating(false);
    }
  };

  // Step 1 Validation
  const validateStep1 = () => {
    const errs: Record<string, string> = {};

    if (!shopName.trim()) {
      errs.shopName = 'Shop Name is required';
    }

    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    if (!cleanPhone) {
      errs.phone = 'Contact Phone number is required';
    } else if (cleanPhone.length < 10) {
      errs.phone = `Phone number must be at least 10 digits (currently ${cleanPhone.length})`;
    }

    if (!openingTime) {
      errs.openingTime = 'Opening time is required';
    }
    if (!closingTime) {
      errs.closingTime = 'Closing time is required';
    } else if (openingTime && closingTime && openingTime >= closingTime) {
      errs.closingTime = 'Closing time must be after opening time';
    }

    if (!city.trim()) {
      errs.city = 'City is required';
    }
    if (!address.trim()) {
      errs.address = 'Street Address is required';
    }

    if (!latitude.trim() || !longitude.trim()) {
      errs.location = 'Shop location coordinates are mandatory. Please drag the pin on the map or click "Use Current GPS".';
    } else {
      const latNum = parseFloat(latitude);
      const lngNum = parseFloat(longitude);
      if (isNaN(latNum) || latNum < -90 || latNum > 90) {
        errs.location = 'Latitude must be between -90.0 and 90.0';
      }
      if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
        errs.location = 'Longitude must be between -180.0 and 180.0';
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstMsg = Object.values(errs)[0];
      setError(firstMsg);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return false;
    }

    setFieldErrors({});
    setError(null);
    return true;
  };

  // Step 2 Validation (Aadhaar & PAN are strictly mandatory)
  const validateStep2 = () => {
    const errs: Record<string, string> = {};

    if (!ownerName.trim()) {
      errs.ownerName = 'Owner Full Name is mandatory';
    }

    if (!email.trim()) {
      errs.email = 'Owner / Contact Email is mandatory';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address';
    } else if (!isEmailVerified) {
      errs.email = 'Owner email address must be verified with 6-digit OTP before proceeding';
    }

    const cleanAadhaar = aadhaarNumber.replace(/\s+/g, '');
    if (!cleanAadhaar) {
      errs.aadhaarNumber = 'Owner Aadhaar Number is mandatory';
    } else if (cleanAadhaar.length !== 12 || !/^\d{12}$/.test(cleanAadhaar)) {
      errs.aadhaarNumber = `Aadhaar number must be exactly 12 digits (currently ${cleanAadhaar.length} digits)`;
    }

    if (!aadhaarImage) {
      errs.aadhaarImage = 'Aadhaar Card document copy (Image or PDF) is mandatory';
    }

    const cleanPan = panNumber.replace(/\s+/g, '').toUpperCase();
    if (!cleanPan) {
      errs.panNumber = 'Owner PAN Number is mandatory';
    } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      errs.panNumber = `Invalid PAN format "${panNumber}". Format must be 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)`;
    }

    if (!panImage) {
      errs.panImage = 'PAN Card document copy (Image or PDF) is mandatory';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstMsg = Object.values(errs)[0];
      setError(firstMsg);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return false;
    }

    setFieldErrors({});
    setError(null);
    return true;
  };

  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep1()) {
      setCurrentStep(2);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep2()) {
      setCurrentStep(3);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  // Final Submit from Step 3
  const handleFinalSubmit = async () => {
    if (!validateStep1() || !validateStep2()) return;

    const formattedOpen = openingTime.length === 5 ? `${openingTime}:00` : openingTime;
    const formattedClose = closingTime.length === 5 ? `${closingTime}:00` : closingTime;

    const parsedLat = parseFloat(latitude);
    const parsedLng = parseFloat(longitude);
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    const cleanAadhaar = aadhaarNumber.replace(/\s+/g, '');
    const cleanPan = panNumber.replace(/\s+/g, '').toUpperCase();

    const payload: CreateShopPayload = {
      shopName: shopName.trim(),
      name: shopName.trim(),
      description: description.trim() || undefined,
      imageUrl: shopPhoto || undefined,
      category,
      phone: cleanPhone,
      email: email.trim() || undefined,
      ownerName: ownerName.trim() || undefined,
      address: address.trim(),
      city: city.trim(),
      latitude: parsedLat,
      longitude: parsedLng,
      openingTime: formattedOpen,
      closingTime: formattedClose,
      ownerAadhaarNumber: cleanAadhaar,
      ownerAadhaarImageUrl: aadhaarImage,
      ownerPanNumber: cleanPan,
      ownerPanImageUrl: panImage,
      ownerPhotoUrl: ownerPhoto || undefined,
    };

    setError(null);
    try {
      const success = await onSubmit(payload);
      if (success) {
        setSubmittedShopName(shopName.trim());
        setSubmissionComplete(true);
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to submit shop registration. Please check all details and try again.';
      setError(msg);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const formatHoursDisplay = (open: string, close: string) => {
    const formatTime = (t: string) => {
      const [h, m] = t.split(':');
      const hour = parseInt(h, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const h12 = hour % 12 || 12;
      return `${h12}:${m || '00'} ${ampm}`;
    };
    return `${formatTime(open)} – ${formatTime(close)}`;
  };

  // Live PAN format check
  const cleanPanValue = panNumber.replace(/\s+/g, '').toUpperCase();
  const isPanFormatValid = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPanValue);

  // Live Aadhaar format check
  const cleanAadhaarValue = aadhaarNumber.replace(/\s+/g, '');
  const isAadhaarFormatValid = cleanAadhaarValue.length === 12 && /^\d{12}$/.test(cleanAadhaarValue);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        backdropFilter: 'blur(6px)',
      }}
    >
      <div
        className="card"
        style={{
          width: 760,
          maxWidth: '100%',
          maxHeight: '90vh',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.35)',
          padding: 0,
          borderRadius: 20,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          border: '1px solid rgba(255, 255, 255, 0.2)',
        }}
      >
        {/* ============================================================ */}
        {/* TOP PINNED SECTION: HEADER & MODERN STEPPER & ERROR BANNER   */}
        {/* ============================================================ */}
        <div style={{ flexShrink: 0, backgroundColor: '#FFFFFF', borderBottom: '1px solid #EADFC8', zIndex: 10 }}>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderBottom: '1px solid #F3EDE2',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #0F5132 0%, #16A34A 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  boxShadow: '0 4px 10px rgba(15, 81, 50, 0.25)',
                }}
              >
                <Store size={22} />
              </div>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#111827', letterSpacing: '-0.2px' }}>
                  Register New Store Outlet
                </h2>
                <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0 0' }}>
                  Onboard your retail branch or restaurant for zero-wait customer pickups
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              disabled={loading}
              aria-label="Close modal"
              style={{
                background: '#F3F4F6',
                border: 'none',
                cursor: 'pointer',
                color: '#4B5563',
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#E5E7EB';
                e.currentTarget.style.color = '#111827';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#F3F4F6';
                e.currentTarget.style.color = '#4B5563';
              }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Stepper Navigation */}
          <div
            style={{
              padding: '12px 24px',
              backgroundColor: '#FAF7F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            {/* Step 1 Pill */}
            <button
              type="button"
              onClick={() => {
                if (currentStep > 1) setCurrentStep(1);
              }}
              disabled={currentStep === 1}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                background: 'transparent',
                cursor: currentStep > 1 ? 'pointer' : 'default',
                padding: '4px 6px',
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  backgroundColor: currentStep === 1 ? '#0F5132' : currentStep > 1 ? '#16A34A' : '#E5E7EB',
                  color: currentStep >= 1 ? '#FFFFFF' : '#9CA3AF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  boxShadow: currentStep === 1 ? '0 2px 8px rgba(15, 81, 50, 0.3)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {currentStep > 1 ? <Check size={14} /> : '1'}
              </div>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: currentStep === 1 ? 700 : 500,
                  color: currentStep === 1 ? '#0F5132' : '#6B7280',
                }}
              >
                1. Store & Location
              </span>
            </button>

            <div
              style={{
                flex: 1,
                height: 2,
                backgroundColor: currentStep >= 2 ? '#0F5132' : '#E5E7EB',
                transition: 'background-color 0.3s ease',
              }}
            />

            {/* Step 2 Pill */}
            <button
              type="button"
              onClick={() => {
                if (currentStep === 3) setCurrentStep(2);
              }}
              disabled={currentStep === 2 || currentStep === 1}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                background: 'transparent',
                cursor: currentStep === 3 ? 'pointer' : 'default',
                padding: '4px 6px',
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  backgroundColor: currentStep === 2 ? '#0F5132' : currentStep > 2 ? '#16A34A' : '#E5E7EB',
                  color: currentStep >= 2 ? '#FFFFFF' : '#9CA3AF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  boxShadow: currentStep === 2 ? '0 2px 8px rgba(15, 81, 50, 0.3)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {currentStep > 2 ? <Check size={14} /> : '2'}
              </div>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: currentStep === 2 ? 700 : 500,
                  color: currentStep === 2 ? '#0F5132' : '#6B7280',
                }}
              >
                2. Owner & KYC
              </span>
            </button>

            <div
              style={{
                flex: 1,
                height: 2,
                backgroundColor: currentStep === 3 ? '#0F5132' : '#E5E7EB',
                transition: 'background-color 0.3s ease',
              }}
            />

            {/* Step 3 Pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 6px',
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  backgroundColor: currentStep === 3 ? '#0F5132' : '#E5E7EB',
                  color: currentStep === 3 ? '#FFFFFF' : '#9CA3AF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  boxShadow: currentStep === 3 ? '0 2px 8px rgba(15, 81, 50, 0.3)' : 'none',
                }}
              >
                3
              </div>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: currentStep === 3 ? 700 : 500,
                  color: currentStep === 3 ? '#0F5132' : '#6B7280',
                }}
              >
                3. Verification
              </span>
            </div>
          </div>

          {/* Sticky Error Notification Banner */}
          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 20px',
                backgroundColor: '#FEF2F2',
                borderBottom: '1.5px solid #F87171',
                color: '#991B1B',
                fontSize: 13,
                fontWeight: 600,
                animation: 'fadeIn 0.2s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#991B1B', padding: 2 }}
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* SCROLLABLE FORM BODY                                         */}
        {/* ============================================================ */}
        <div ref={scrollContainerRef} style={{ flex: 1, overflowY: 'auto' }}>
          {submissionComplete ? (
            <div style={{ padding: '36px 28px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  backgroundColor: '#FEF3C7',
                  border: '2px solid #FCD34D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#D97706',
                  boxShadow: '0 6px 18px rgba(217, 119, 6, 0.22)',
                }}
              >
                <Clock size={34} />
              </div>

              <div>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '4px 14px',
                    borderRadius: 20,
                    backgroundColor: '#FEF3C7',
                    border: '1px solid #FCD34D',
                    color: '#92400E',
                    fontSize: 11.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    marginBottom: 8,
                  }}
                >
                  Status: PENDING_APPROVAL
                </span>
                <h3 style={{ fontSize: 22, fontWeight: 800, color: '#111827', margin: '4px 0' }}>
                  Shop Application Submitted!
                </h3>
                <p style={{ fontSize: 13.5, color: '#4B5563', maxWidth: 480, margin: '8px auto 0 auto', lineHeight: 1.5 }}>
                  Thank you for registering <strong>{submittedShopName || shopName}</strong>. Your outlet details, verified owner email, and KYC proofs have been submitted for administrative compliance review.
                </p>
              </div>

              {/* Progress Summary Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                  width: '100%',
                  maxWidth: 520,
                  marginTop: 6,
                }}
              >
                <div style={{ padding: '14px', backgroundColor: '#FAF7F0', borderRadius: 10, border: '1px solid #EADFC8', textAlign: 'left' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={13} /> Step 1: Owner Email
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', marginTop: 3 }}>
                    Verified ({email})
                  </div>
                </div>

                <div style={{ padding: '14px', backgroundColor: '#FAF7F0', borderRadius: 10, border: '1px solid #EADFC8', textAlign: 'left' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={13} /> Step 2: KYC Documents
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', marginTop: 3 }}>
                    Aadhaar & PAN Submitted
                  </div>
                </div>
              </div>

              {/* Administrative Review Information */}
              <div
                style={{
                  backgroundColor: '#F9FAFB',
                  border: '1px solid #E5E7EB',
                  borderRadius: 12,
                  padding: '16px 20px',
                  maxWidth: 520,
                  width: '100%',
                  textAlign: 'left',
                  fontSize: 12.5,
                  color: '#4B5563',
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ color: '#111827' }}>What happens next?</strong>
                <ul style={{ margin: '8px 0 0 0', paddingLeft: 18 }}>
                  <li>QueueLess administration will review your Government ID proofs (Aadhaar & PAN).</li>
                  <li>Pickup coordinates and store operational hours will be verified.</li>
                  <li>You will receive an email once approved, and your shop management portal will be unlocked.</li>
                </ul>
              </div>

              <Button
                variant="primary"
                size="md"
                onClick={onClose}
                style={{ marginTop: 8, minWidth: 220 }}
              >
                Close & Return to Dashboard
              </Button>
            </div>
          ) : (
            <>
              {/* ============================================================ */}
              {/* STEP 1: STORE & COUNTER LOCATION                             */}
              {/* ============================================================ */}
          {currentStep === 1 && (
            <form onSubmit={handleNextFromStep1} style={{ padding: '24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* 1.1 Storefront & Basic Information Card */}
                <div
                  style={{
                    padding: '20px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    border: '1px solid #EADFC8',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid #F3EDE2', paddingBottom: 10 }}>
                    <Store size={18} color="#0F5132" />
                    <span style={{ fontSize: 14.5, fontWeight: 700, color: '#111827' }}>
                      Store Information
                    </span>
                  </div>

                  {/* Store Photo Upload */}
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' }}>
                      Shop Photo / Storefront Image
                    </label>
                    {shopPhoto ? (
                      <div
                        style={{
                          position: 'relative',
                          display: 'inline-block',
                          maxWidth: 240,
                          borderRadius: 10,
                          overflow: 'hidden',
                          border: '1px solid #E5E7EB',
                        }}
                      >
                        <img
                          src={shopPhoto}
                          alt="Shop Front"
                          style={{ width: '100%', maxHeight: 110, objectFit: 'cover', display: 'block' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShopPhoto('')}
                          style={{
                            position: 'absolute',
                            top: 4,
                            right: 4,
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            color: '#FFF',
                            border: 'none',
                            borderRadius: '50%',
                            width: 22,
                            height: 22,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          padding: '14px 16px',
                          borderRadius: 10,
                          border: '1.5px dashed #D1D5DB',
                          backgroundColor: '#FAF7F0',
                          cursor: 'pointer',
                          fontSize: 13,
                          color: '#4B5563',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <Camera size={18} color="#0F5132" />
                        <span style={{ fontWeight: 600 }}>Upload Storefront Banner</span>
                        <span style={{ fontSize: 11.5, color: '#9CA3AF' }}>(JPG, PNG, WebP max 8MB)</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handlePhotoUpload(file, setShopPhoto, 900);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* Shop Name & Category */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                        Shop Name <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Green Mart Indiranagar"
                        value={shopName}
                        onChange={(e) => {
                          setShopName(e.target.value);
                          clearFieldError('shopName');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.shopName ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.shopName ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.shopName && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.shopName}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                        Category <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as ShopCategory)}
                        className="form-input"
                      >
                        {SHOP_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {SHOP_CATEGORY_LABELS[cat] || cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Phone & Timings */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        <Phone size={12} color="#6B7280" />
                        Contact Phone <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearFieldError('phone');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.phone ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.phone ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.phone && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.phone}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        <Clock size={12} color="#6B7280" />
                        Opening Time <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="time"
                        value={openingTime}
                        onChange={(e) => {
                          setOpeningTime(e.target.value);
                          clearFieldError('openingTime');
                        }}
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        <Clock size={12} color="#6B7280" />
                        Closing Time <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="time"
                        value={closingTime}
                        onChange={(e) => {
                          setClosingTime(e.target.value);
                          clearFieldError('closingTime');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.closingTime ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.closingTime ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.closingTime && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.closingTime}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                      Description (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Brief description of store specialties and pickup counter entrance..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="form-input"
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                </div>

                {/* 1.2 Store Address & Interactive Counter Location */}
                <div
                  style={{
                    padding: '20px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    border: '1px solid #EADFC8',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid #F3EDE2',
                      paddingBottom: 12,
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Building2 size={18} color="#0F5132" />
                      <div>
                        <span style={{ fontSize: 14.5, fontWeight: 700, color: '#111827' }}>
                          Store Address & Counter Location
                        </span>
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 11,
                            fontWeight: 700,
                            backgroundColor: '#FEF3C7',
                            color: '#92400E',
                            padding: '2px 8px',
                            borderRadius: 12,
                            border: '1px solid #FCD34D',
                          }}
                        >
                          Mandatory *
                        </span>
                      </div>
                    </div>

                    {/* LIVE LOCATION & ADDRESS DETECTION BUTTON */}
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleDetectLiveLocationAndAddress}
                      isLoading={isLocating}
                      loadingText="Locating..."
                      icon={<MapPin size={14} style={{ flexShrink: 0 }} />}
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        padding: '7px 14px',
                        borderRadius: 8,
                        backgroundColor: '#0F5132',
                        color: '#FFFFFF',
                        boxShadow: '0 2px 6px rgba(15, 81, 50, 0.25)',
                      }}
                    >
                      Detect Live Address
                    </Button>
                  </div>

                  {/* Quick-Action Tip & Address Resolver */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      padding: '8px 12px',
                      backgroundColor: '#F0FDF4',
                      borderRadius: 8,
                      border: '1px solid #BBF7D0',
                      fontSize: 12,
                      color: '#166534',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={14} color="#16A34A" style={{ flexShrink: 0 }} />
                      <span>
                        Click <strong>Detect Live Address</strong> to auto-capture your counter GPS and fill your City & Street Address.
                      </span>
                    </div>
                    {latitude && longitude && (
                      <button
                        type="button"
                        onClick={handleFetchAddressFromPinnedLocation}
                        disabled={isLocating}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#0F5132',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          whiteSpace: 'nowrap',
                          padding: 0,
                        }}
                      >
                        Refresh Address from Pin
                      </button>
                    )}
                  </div>

                  {/* City & Street Address Inputs */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                        City <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Bangalore"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          clearFieldError('city');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.city ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.city ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.city && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.city}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                        Street Address <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 100 Feet Road, HAL 2nd Stage"
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          clearFieldError('address');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.address ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.address ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.address && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.address}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Interactive Leaflet Map Picker (Compact mode - no duplicate headers/buttons) */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#374151' }}>
                        <Compass size={14} color="#0F5132" />
                        <span>Interactive Location Map</span>
                      </div>
                      <span style={{ fontSize: 11.5, color: '#6B7280' }}>
                        Drag pin or click anywhere to pinpoint your store counter
                      </span>
                    </div>

                    <div
                      style={{
                        borderRadius: 12,
                        overflow: 'hidden',
                        border: fieldErrors.location ? '2px solid #DC2626' : '1px solid #D1D5DB',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                      }}
                    >
                      <ShopLocationPicker
                        latitude={latitude ? parseFloat(latitude) : 12.9716}
                        longitude={longitude ? parseFloat(longitude) : 77.5946}
                        onChange={(lat, lng) => {
                          setLatitude(String(lat));
                          setLongitude(String(lng));
                          setLocationStatus(`Location set: (${lat}, ${lng})`);
                          clearFieldError('location');
                        }}
                        autoReverseGeocodeOnDrag={true}
                        onAddressResolved={(geo) => {
                          if (geo.city) {
                            setCity(geo.city);
                            clearFieldError('city');
                          }
                          if (geo.streetAddress) {
                            setAddress(geo.streetAddress);
                            clearFieldError('address');
                          }
                          const fullDesc = [geo.streetAddress, geo.city].filter(Boolean).join(', ');
                          setLocationStatus(`Address updated from pin: ${fullDesc}`);
                        }}
                        height={250}
                        compact={true}
                      />
                    </div>

                    {fieldErrors.location && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11.5, marginTop: 6, fontWeight: 600 }}>
                        <AlertCircle size={13} />
                        <span>{fieldErrors.location}</span>
                      </div>
                    )}
                  </div>

                  {/* Coordinates & Pinned Status Bar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      padding: '10px 14px',
                      backgroundColor: '#FAF7F0',
                      borderRadius: 10,
                      border: '1px solid #EADFC8',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ fontSize: 12 }}>
                        <span style={{ color: '#6B7280' }}>Latitude: </span>
                        <strong style={{ fontFamily: 'monospace', color: '#111827' }}>{latitude || 'Not set'}</strong>
                      </div>
                      <div style={{ fontSize: 12 }}>
                        <span style={{ color: '#6B7280' }}>Longitude: </span>
                        <strong style={{ fontFamily: 'monospace', color: '#111827' }}>{longitude || 'Not set'}</strong>
                      </div>
                    </div>

                    {latitude && longitude ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#0F5132', fontSize: 12, fontWeight: 600 }}>
                        {isLocating ? (
                          <RefreshCw size={13} className="animate-spin" color="#0F5132" />
                        ) : (
                          <Check size={14} color="#16A34A" />
                        )}
                        <span style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={locationStatus || 'Location Pinned'}>
                          {locationStatus || 'Location Pinned'}
                        </span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 11.5, color: '#D97706', fontWeight: 600 }}>
                        * Pin required on map
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 1 Footer Navigation */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  marginTop: 24,
                  borderTop: '1px solid #F3EDE2',
                  paddingTop: 16,
                }}
              >
                <Button variant="outline" size="md" type="button" onClick={onClose}>
                  Cancel
                </Button>
                <Button variant="primary" size="md" type="submit" icon={<ArrowRight size={16} />}>
                  Next: Owner & KYC Proofs
                </Button>
              </div>
            </form>
          )}

          {/* ============================================================ */}
          {/* STEP 2: OWNER IDENTITY & KYC PROOFS                         */}
          {/* ============================================================ */}
          {currentStep === 2 && (
            <form onSubmit={handleNextFromStep2} style={{ padding: '24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* 2.1 Owner Profile Card */}
                <div
                  style={{
                    padding: '20px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    border: '1px solid #EADFC8',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid #F3EDE2', paddingBottom: 10 }}>
                    <UserCheck size={18} color="#0F5132" />
                    <span style={{ fontSize: 14.5, fontWeight: 700, color: '#111827' }}>
                      Store Owner Profile
                    </span>
                  </div>

                  {/* Owner Photo */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    {ownerPhoto ? (
                      <div style={{ position: 'relative', width: 72, height: 72, flexShrink: 0 }}>
                        <img
                          src={ownerPhoto}
                          alt="Owner preview"
                          style={{
                            width: 72,
                            height: 72,
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '2.5px solid #0F5132',
                            boxShadow: '0 4px 10px rgba(0,0,0,0.1)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setOwnerPhoto('')}
                          style={{
                            position: 'absolute',
                            top: -2,
                            right: -2,
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            backgroundColor: '#DC2626',
                            color: '#FFFFFF',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          width: 72,
                          height: 72,
                          borderRadius: '50%',
                          backgroundColor: '#FAF7F0',
                          border: '2px dashed #D1D5DB',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#6B7280',
                          flexShrink: 0,
                        }}
                      >
                        <Camera size={26} color="#0F5132" />
                      </div>
                    )}

                    <div style={{ flex: 1 }}>
                      <label
                        className="btn btn-secondary btn-sm"
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}
                      >
                        <Upload size={14} />
                        <span>{ownerPhoto ? 'Change Owner Photo' : 'Upload Owner Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handlePhotoUpload(file, setOwnerPhoto, 600);
                          }}
                        />
                      </label>
                      <div style={{ fontSize: 11.5, color: '#6B7280', marginTop: 4 }}>
                        Clear passport photograph or portrait of the business owner
                      </div>
                    </div>
                  </div>

                  {/* Owner Full Name & Contact Email */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                        Owner Full Name <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Maha Aswin"
                        value={ownerName}
                        onChange={(e) => {
                          setOwnerName(e.target.value);
                          clearFieldError('ownerName');
                        }}
                        className="form-input"
                        style={{
                          borderColor: fieldErrors.ownerName ? '#DC2626' : undefined,
                          backgroundColor: fieldErrors.ownerName ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.ownerName && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.ownerName}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', margin: 0 }}>
                          Owner / Contact Email <span style={{ color: '#DC2626' }}>*</span>
                        </label>
                        {isEmailVerified ? (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={13} /> Email Verified
                          </span>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#DC2626' }}>
                            Unverified • OTP Required
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="email"
                          placeholder="owner@example.com"
                          value={email}
                          onChange={(e) => {
                            const newEmail = e.target.value;
                            setEmail(newEmail);
                            clearFieldError('email');
                            if (newEmail.trim().toLowerCase() !== user?.email?.toLowerCase() || !user?.emailVerified) {
                              setIsEmailVerified(false);
                              setOtpSuccessMessage(null);
                            } else {
                              setIsEmailVerified(true);
                              setOtpSuccessMessage('Email verified with your active account.');
                            }
                          }}
                          className="form-input"
                          style={{
                            flex: 1,
                            borderColor: fieldErrors.email ? '#DC2626' : isEmailVerified ? '#16A34A' : undefined,
                            backgroundColor: fieldErrors.email ? '#FEF2F2' : undefined,
                          }}
                        />

                        {!isEmailVerified && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={handleSendRegistrationOtp}
                            isLoading={isSendingOtp}
                            loadingText="Sending..."
                            disabled={otpCooldown > 0}
                            style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                          >
                            {otpCooldown > 0 ? `Resend (${otpCooldown}s)` : otpSent ? 'Resend OTP' : 'Verify Email'}
                          </Button>
                        )}
                      </div>

                      {fieldErrors.email && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.email}</span>
                        </div>
                      )}

                      {otpSuccessMessage && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#166534', fontSize: 11.5, marginTop: 6, fontWeight: 600 }}>
                          <CheckCircle2 size={13} color="#16A34A" />
                          <span>{otpSuccessMessage}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2.1.B Dedicated 6-Digit OTP Verification Card */}
                  {!isEmailVerified && otpSent && (
                    <div
                      style={{
                        padding: '16px 18px',
                        backgroundColor: '#FAF7F0',
                        borderRadius: 12,
                        border: '1.5px solid #0F5132',
                        marginTop: 4,
                        animation: 'fadeIn 0.25s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <Mail size={16} color="#0F5132" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#0F5132' }}>
                          Enter 6-Digit Shop Registration OTP
                        </span>
                      </div>
                      <p style={{ fontSize: 12, color: '#4B5563', margin: '0 0 12px 0', lineHeight: 1.4 }}>
                        A single-use verification code was sent to <strong>{email}</strong>. Valid for 5 minutes.
                      </p>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="• • • • • •"
                          value={registrationOtp}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setRegistrationOtp(val);
                            setOtpErrorMessage(null);
                          }}
                          style={{
                            width: 140,
                            height: 40,
                            textAlign: 'center',
                            fontSize: 18,
                            fontWeight: 700,
                            letterSpacing: 4,
                            fontFamily: 'monospace',
                            borderRadius: 8,
                            border: otpErrorMessage ? '2px solid #DC2626' : '2px solid #0F5132',
                            backgroundColor: '#FFFFFF',
                            outline: 'none',
                          }}
                        />

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={handleVerifyRegistrationOtp}
                          isLoading={isVerifyingOtp}
                          loadingText="Verifying..."
                          disabled={registrationOtp.length !== 6}
                        >
                          Verify Code
                        </Button>

                        <button
                          type="button"
                          onClick={handleSendRegistrationOtp}
                          disabled={otpCooldown > 0 || isSendingOtp}
                          style={{
                            background: 'none',
                            border: 'none',
                            fontSize: 12,
                            fontWeight: 600,
                            color: otpCooldown > 0 ? '#9CA3AF' : '#0F5132',
                            cursor: otpCooldown > 0 ? 'default' : 'pointer',
                            textDecoration: 'underline',
                            padding: '4px 8px',
                          }}
                        >
                          {otpCooldown > 0 ? `Resend code in ${otpCooldown}s` : 'Resend Code'}
                        </button>
                      </div>

                      {otpErrorMessage && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#DC2626', fontSize: 12, marginTop: 8, fontWeight: 600 }}>
                          <AlertCircle size={13} />
                          <span>{otpErrorMessage}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2.2 Government KYC Section (Aadhaar & PAN Mandatory) */}
                <div
                  style={{
                    padding: '20px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    border: '1px solid #EADFC8',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid #F3EDE2',
                      paddingBottom: 10,
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ShieldCheck size={18} color="#0F5132" />
                      <span style={{ fontSize: 14.5, fontWeight: 700, color: '#111827' }}>
                        Government KYC Verification (Aadhaar & PAN)
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        backgroundColor: '#FEF3C7',
                        color: '#92400E',
                        padding: '2px 8px',
                        borderRadius: 12,
                        border: '1px solid #FCD34D',
                      }}
                    >
                      Mandatory KYC *
                    </span>
                  </div>

                  {!isEmailVerified && (
                    <div
                      style={{
                        padding: '12px 14px',
                        backgroundColor: '#FEF3C7',
                        borderRadius: 10,
                        border: '1px solid #FCD34D',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        color: '#92400E',
                        fontSize: 12.5,
                      }}
                    >
                      <AlertCircle size={16} color="#D97706" style={{ flexShrink: 0 }} />
                      <div>
                        <strong>Email Verification Required</strong>: Please verify your owner email address above using the 6-digit OTP code before uploading Government KYC documents.
                      </div>
                    </div>
                  )}

                  <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>
                    Please provide your 12-digit Aadhaar & 10-character PAN details. You can upload documents as <strong>Images (JPG, PNG)</strong> or <strong>PDF files</strong> (up to 5MB).
                  </p>

                  {/* Aadhaar Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', margin: 0 }}>
                          Owner Aadhaar Number <span style={{ color: '#DC2626' }}>*</span>
                        </label>
                        <span style={{ fontSize: 11, fontWeight: 700, color: isAadhaarFormatValid ? '#16A34A' : '#DC2626' }}>
                          {isAadhaarFormatValid ? '✓ 12/12 Complete' : `${cleanAadhaarValue.length}/12 Digits`}
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. 1234 5678 9012"
                        value={aadhaarNumber}
                        onChange={(e) => {
                          setAadhaarNumber(formatAadhaar(e.target.value));
                          clearFieldError('aadhaarNumber');
                        }}
                        maxLength={14}
                        className="form-input"
                        style={{
                          letterSpacing: 1.5,
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          borderColor: fieldErrors.aadhaarNumber ? '#DC2626' : isAadhaarFormatValid ? '#16A34A' : undefined,
                          backgroundColor: fieldErrors.aadhaarNumber ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.aadhaarNumber && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.aadhaarNumber}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 4, display: 'block' }}>
                        Aadhaar Document Copy (Image / PDF) <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      {aadhaarImage ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 10,
                            backgroundColor: '#FAF7F0',
                            border: '1px solid #EADFC8',
                          }}
                        >
                          {isPdfDocument(aadhaarImage) ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  backgroundColor: '#FEE2E2',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#DC2626',
                                  fontWeight: 800,
                                  fontSize: 10,
                                }}
                              >
                                PDF
                              </div>
                              <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>Aadhaar_Document.pdf</div>
                                <a
                                  href={aadhaarImage}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontSize: 11, color: '#0F5132', display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'underline' }}
                                >
                                  <span>View PDF</span>
                                  <ExternalLink size={10} />
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <img
                                src={aadhaarImage}
                                alt="Aadhaar"
                                style={{ width: 44, height: 34, objectFit: 'cover', borderRadius: 4, border: '1px solid #E5E7EB' }}
                              />
                              <span style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>Aadhaar Photo Attached</span>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setAadhaarImage('');
                              setFieldErrors((prev) => ({ ...prev, aadhaarImage: 'Aadhaar document copy is mandatory' }));
                            }}
                            style={{
                              backgroundColor: '#DC2626',
                              color: '#FFF',
                              border: 'none',
                              borderRadius: '50%',
                              width: 22,
                              height: 22,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              padding: '10px 14px',
                              borderRadius: 10,
                              border: fieldErrors.aadhaarImage ? '1.5px dashed #DC2626' : '1.5px dashed #D1D5DB',
                              backgroundColor: fieldErrors.aadhaarImage ? '#FEF2F2' : '#FAF7F0',
                              cursor: 'pointer',
                              fontSize: 12.5,
                              color: fieldErrors.aadhaarImage ? '#DC2626' : '#4B5563',
                            }}
                          >
                            <Upload size={14} />
                            <span>Upload Aadhaar (Image / PDF)</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleDocumentUpload(file, setAadhaarImage, 'Aadhaar Document', 'aadhaarImage');
                              }}
                            />
                          </label>
                          {fieldErrors.aadhaarImage && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                              <AlertCircle size={12} />
                              <span>{fieldErrors.aadhaarImage}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PAN Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', margin: 0 }}>
                          Owner PAN Number <span style={{ color: '#DC2626' }}>*</span>
                        </label>
                        <span style={{ fontSize: 11, fontWeight: 700, color: isPanFormatValid ? '#16A34A' : cleanPanValue.length === 10 ? '#DC2626' : '#9CA3AF' }}>
                          {isPanFormatValid ? '✓ Valid Format' : `${cleanPanValue.length}/10 Characters`}
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. ABCDE1234F"
                        value={panNumber}
                        onChange={(e) => {
                          setPanNumber(formatPan(e.target.value));
                          clearFieldError('panNumber');
                        }}
                        maxLength={10}
                        className="form-input"
                        style={{
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          borderColor: fieldErrors.panNumber ? '#DC2626' : isPanFormatValid ? '#16A34A' : undefined,
                          backgroundColor: fieldErrors.panNumber ? '#FEF2F2' : undefined,
                        }}
                      />
                      {fieldErrors.panNumber ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                          <AlertCircle size={12} />
                          <span>{fieldErrors.panNumber}</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                          Standard 10-char code (5 letters, 4 digits, 1 letter)
                        </span>
                      )}
                    </div>

                    <div>
                      <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 4, display: 'block' }}>
                        PAN Card Copy (Image / PDF) <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      {panImage ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 10,
                            backgroundColor: '#FAF7F0',
                            border: '1px solid #EADFC8',
                          }}
                        >
                          {isPdfDocument(panImage) ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  backgroundColor: '#FEE2E2',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#DC2626',
                                  fontWeight: 800,
                                  fontSize: 10,
                                }}
                              >
                                PDF
                              </div>
                              <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>PAN_Document.pdf</div>
                                <a
                                  href={panImage}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontSize: 11, color: '#0F5132', display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'underline' }}
                                >
                                  <span>View PDF</span>
                                  <ExternalLink size={10} />
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <img
                                src={panImage}
                                alt="PAN"
                                style={{ width: 44, height: 34, objectFit: 'cover', borderRadius: 4, border: '1px solid #E5E7EB' }}
                              />
                              <span style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>PAN Photo Attached</span>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setPanImage('');
                              setFieldErrors((prev) => ({ ...prev, panImage: 'PAN card copy is mandatory' }));
                            }}
                            style={{
                              backgroundColor: '#DC2626',
                              color: '#FFF',
                              border: 'none',
                              borderRadius: '50%',
                              width: 22,
                              height: 22,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              padding: '10px 14px',
                              borderRadius: 10,
                              border: fieldErrors.panImage ? '1.5px dashed #DC2626' : '1.5px dashed #D1D5DB',
                              backgroundColor: fieldErrors.panImage ? '#FEF2F2' : '#FAF7F0',
                              cursor: 'pointer',
                              fontSize: 12.5,
                              color: fieldErrors.panImage ? '#DC2626' : '#4B5563',
                            }}
                          >
                            <Upload size={14} />
                            <span>Upload PAN (Image / PDF)</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleDocumentUpload(file, setPanImage, 'PAN Document', 'panImage');
                              }}
                            />
                          </label>
                          {fieldErrors.panImage && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#DC2626', fontSize: 11, marginTop: 4, fontWeight: 600 }}>
                              <AlertCircle size={12} />
                              <span>{fieldErrors.panImage}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2 Footer Navigation */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginTop: 24,
                  borderTop: '1px solid #F3EDE2',
                  paddingTop: 16,
                }}
              >
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  onClick={() => {
                    setCurrentStep(1);
                    if (scrollContainerRef.current) {
                      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  icon={<ArrowLeft size={16} />}
                >
                  Back to Store & Location
                </Button>
                <Button variant="primary" size="md" type="submit" icon={<ArrowRight size={16} />}>
                  Next: Review & Verification
                </Button>
              </div>
            </form>
          )}

          {/* ============================================================ */}
          {/* STEP 3: REVIEW & VERIFICATION                                */}
          {/* ============================================================ */}
          {currentStep === 3 && (
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Header Callout */}
              <div
                style={{
                  padding: '14px 18px',
                  backgroundColor: '#F0FDF4',
                  borderRadius: 12,
                  border: '1px solid #BBF7D0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Sparkles size={20} color="#16A34A" />
                <div style={{ fontSize: 13, color: '#166534' }}>
                  <strong>Review Registration Details</strong>: Please confirm that your store profile, counter address, pinned coordinates, and KYC documents are accurate before submission.
                </div>
              </div>

              {/* Card 1: Store Details */}
              <div
                style={{
                  padding: '18px 20px',
                  borderRadius: 14,
                  border: '1px solid #EADFC8',
                  backgroundColor: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Store size={18} color="#0F5132" />
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
                      Store Information
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(1);
                      if (scrollContainerRef.current) {
                        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px' }}
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                </div>

                {shopPhoto && (
                  <div style={{ borderRadius: 10, overflow: 'hidden', maxHeight: 130, border: '1px solid #E5E7EB' }}>
                    <img src={shopPhoto} alt="Shop Front" style={{ width: '100%', maxHeight: 130, objectFit: 'cover' }} />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, fontSize: 13 }}>
                  <div>
                    <span style={{ fontSize: 11, color: '#6B7280', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Shop Name</span>
                    <strong style={{ color: '#111827' }}>{shopName}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: 11, color: '#6B7280', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Category</span>
                    <span style={{ color: '#111827' }}>{SHOP_CATEGORY_LABELS[category] || category}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: 11, color: '#6B7280', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Phone</span>
                    <span style={{ color: '#111827', fontFamily: 'monospace' }}>{phone}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: 11, color: '#6B7280', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Operating Hours</span>
                    <span style={{ color: '#111827' }}>{formatHoursDisplay(openingTime, closingTime)}</span>
                  </div>
                </div>

                {description && (
                  <div style={{ fontSize: 12.5, color: '#4B5563', borderTop: '1px dashed #E5E7EB', paddingTop: 10 }}>
                    <strong>Description:</strong> {description}
                  </div>
                )}
              </div>

              {/* Card 2: Pinned Map Location */}
              <div
                style={{
                  padding: '18px 20px',
                  borderRadius: 14,
                  border: '1px solid #EADFC8',
                  backgroundColor: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <MapPin size={18} color="#0F5132" />
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
                      Counter Location & Coordinates
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(1);
                      if (scrollContainerRef.current) {
                        scrollContainerRef.current.scrollTo({ top: 400, behavior: 'smooth' });
                      }
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px' }}
                  >
                    <Edit3 size={13} />
                    <span>Change on Map</span>
                  </button>
                </div>

                <div style={{ fontSize: 13 }}>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ fontSize: 11, color: '#6B7280', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>
                      Street Address & City
                    </span>
                    <strong style={{ color: '#111827' }}>
                      {address}, {city}
                    </strong>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                      padding: '10px 14px',
                      backgroundColor: '#FAF7F0',
                      borderRadius: 10,
                      border: '1px solid #EADFC8',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: 11.5, color: '#6B7280' }}>GPS Coordinates: </span>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#111827' }}>
                        {latitude}, {longitude}
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: '#16A34A', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Check size={14} /> Location Verified on Map
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Owner & KYC */}
              <div
                style={{
                  padding: '18px 20px',
                  borderRadius: 14,
                  border: '1px solid #EADFC8',
                  backgroundColor: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <UserCheck size={18} color="#0F5132" />
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
                      Owner Profile & Government KYC
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(2);
                      if (scrollContainerRef.current) {
                        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px' }}
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {ownerPhoto ? (
                    <img
                      src={ownerPhoto}
                      alt="Owner Preview"
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid #0F5132',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        backgroundColor: '#FAF7F0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6B7280',
                      }}
                    >
                      <UserCheck size={24} color="#0F5132" />
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: '#111827' }}>
                      {ownerName || 'Store Partner'}
                    </div>
                    {email && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <span style={{ fontSize: 12, color: '#6B7280' }}>{email}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <CheckCircle2 size={12} /> Email Verified
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Aadhaar & PAN verification blocks */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 12,
                    borderTop: '1px solid #F3EDE2',
                    paddingTop: 12,
                  }}
                >
                  <div style={{ padding: '10px 14px', backgroundColor: '#FAF7F0', borderRadius: 10, border: '1px solid #EADFC8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>
                        Aadhaar Document
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A' }}>✓ Provided</span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, fontFamily: 'monospace', color: '#111827', marginTop: 4 }}>
                      {aadhaarNumber}
                    </div>
                    {aadhaarImage && (
                      <div style={{ marginTop: 8 }}>
                        {isPdfDocument(aadhaarImage) ? (
                          <a
                            href={aadhaarImage}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#0F5132', textDecoration: 'underline', fontWeight: 600 }}
                          >
                            <FileText size={14} color="#DC2626" />
                            <span>View Aadhaar PDF</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <img
                            src={aadhaarImage}
                            alt="Aadhaar Document"
                            style={{ maxHeight: 60, borderRadius: 6, border: '1px solid #D1D5DB', objectFit: 'contain' }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div style={{ padding: '10px 14px', backgroundColor: '#FAF7F0', borderRadius: 10, border: '1px solid #EADFC8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase' }}>
                        PAN Card Document
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A' }}>✓ Provided</span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, fontFamily: 'monospace', color: '#111827', marginTop: 4 }}>
                      {panNumber}
                    </div>
                    {panImage && (
                      <div style={{ marginTop: 8 }}>
                        {isPdfDocument(panImage) ? (
                          <a
                            href={panImage}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#0F5132', textDecoration: 'underline', fontWeight: 600 }}
                          >
                            <FileText size={14} color="#DC2626" />
                            <span>View PAN PDF</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <img
                            src={panImage}
                            alt="PAN Document"
                            style={{ maxHeight: 60, borderRadius: 6, border: '1px solid #D1D5DB', objectFit: 'contain' }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Mandatory Admin Approval Notice Banner */}
              <div
                style={{
                  padding: '14px 18px',
                  backgroundColor: '#FEF3C7',
                  borderRadius: 12,
                  border: '1.5px solid #FCD34D',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <ShieldCheck size={22} color="#D97706" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#92400E', marginBottom: 2 }}>
                    Mandatory Notice: Shop Application Awaits Administrative Review
                  </div>
                  <div style={{ fontSize: 12.5, color: '#78350F', lineHeight: 1.5 }}>
                    Submitting this form registers your store outlet with status <strong>PENDING_APPROVAL</strong>.
                    Our compliance team reviews your Aadhaar, PAN documents, and counter coordinates.
                    Your shop outlet becomes active only after official admin verification.
                  </div>
                </div>
              </div>

              {/* Step 3 Action Buttons */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginTop: 16,
                  borderTop: '1px solid #F3EDE2',
                  paddingTop: 16,
                }}
              >
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  onClick={() => {
                    setCurrentStep(2);
                    if (scrollContainerRef.current) {
                      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  icon={<ArrowLeft size={16} />}
                >
                  Back to Owner & KYC
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={loading}
                  icon={loading ? undefined : <Check size={16} />}
                >
                  {loading ? 'Submitting Registration...' : 'Confirm & Register Outlet'}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
      </div>
    </div>
  );
};
