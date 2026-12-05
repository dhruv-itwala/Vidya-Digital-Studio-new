// src/hooks/useServicePrices.js
import { useEffect, useState, useRef, useCallback } from "react";
import { fetchAllServicePrices } from "../utils/api.endpoints";

const cache = {
  data: null,
  ts: 0,
  ttl: 1000 * 60 * 5, // 5 minutes cache
};

const normalizeServicePrices = (docs = []) => {
  const merged = {};
  for (const doc of docs) {
    if (!doc || typeof doc !== "object") continue;
    const { _id, ...rest } = doc;
    Object.assign(merged, rest);
  }
  return merged;
};

export default function useServicePrices() {
  const [servicePrices, setServicePrices] = useState(cache.data || {});
  const [loading, setLoading] = useState(Boolean(!cache.data));
  const [error, setError] = useState("");
  const mounted = useRef(true);

  const load = useCallback(async (forceRefresh = false) => {
    try {
      setLoading(true);
      setError("");

      if (!forceRefresh && cache.data && Date.now() - cache.ts < cache.ttl) {
        if (mounted.current) {
          setServicePrices(cache.data);
          setLoading(false);
        }
        return;
      }

      const res = await fetchAllServicePrices();
      if (!res?.data?.success || !Array.isArray(res?.data?.data) || !res.data.data.length) {
        throw new Error("Invalid API response");
      }

      const structuredData = normalizeServicePrices(res.data.data);
      cache.data = structuredData;
      cache.ts = Date.now();

      if (mounted.current) setServicePrices(structuredData);
    } catch (err) {
      console.error("useServicePrices:", err);
      if (mounted.current) setError("Failed to load services");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    load(false);
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return {
    servicePrices,
    loading,
    error,
    refresh: () => {
      cache.data = null;
      cache.ts = 0;
      return load(true);
    },
  };
}
