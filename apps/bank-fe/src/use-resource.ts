import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, errorMessage, get } from "./api";

export const useResource = <T>(path: string) => {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    get<T>(path)
      .then((result) => active && setData(result))
      .catch((failure) => {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 401) {
          navigate("/login", { replace: true, state: { from: pathname } });
        } else {
          setError(errorMessage(failure));
        }
      });
    return () => {
      active = false;
    };
  }, [path, pathname, navigate]);

  return { data, error };
};
