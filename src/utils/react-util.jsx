import {useCallback, useEffect, useRef, useState} from "react";

function sameDependencies(left, right) {
	return left !== null && left.length === right.length &&
		left.every((dependency, index) => Object.is(dependency, right[index]));
}

export function useRefresh() {
	const [version, setVersion] = useState(0);
	return useCallback(() => setVersion((currentVersion) => currentVersion + 1), [version]);
}

export function useAsyncMemo(asyncFunction, dependencies) {
	const [result, setResult] = useState({dependencies: null, value: undefined});
	const requestRef = useRef(null);
	const runningRef = useRef(false);
	const versionRef = useRef(0);

	// Keep the most recent function available to the serialized request loop.
	requestRef.current = {asyncFunction, dependencies};

	useEffect(() => {
		versionRef.current += 1;

		if (runningRef.current) return;

		runningRef.current = true;
		const run = async () => {
			let completedVersion = 0;
			while (completedVersion !== versionRef.current) {
				const request = requestRef.current;
				const requestVersion = versionRef.current;
				let value;
				try {
					value = await request.asyncFunction();
				} catch (error) {
					value = error instanceof Error ? error : new Error(String(error));
				}

				completedVersion = requestVersion;
				if (completedVersion === versionRef.current) {
					setResult({dependencies: request.dependencies, value});
				}
			}
			runningRef.current = false;
		};

		void run();
	}, dependencies);

	return sameDependencies(result.dependencies, dependencies) ? result.value : undefined;
}

export function useSwr(value) {
	const staleValueRef = useRef(undefined);
	if (value !== undefined) staleValueRef.current = value;
	return staleValueRef.current;
}

export function useEventListener(target, eventName, listener) {
	if (typeof eventName === 'function') {
		listener = eventName;
		eventName = 'fileTreeChange';
	}

	useEffect(()=>{
		if (target)
			target.addEventListener(eventName,listener);

		return (()=>{
			if (target)
				target.removeEventListener(eventName,listener);
		});
	},[target,eventName,listener]);
}

export function useEventUpdate(target, eventName) {
	let [_,setDummy]=useState({});
	const listenerRef = useRef();
	listenerRef.current = () => setDummy({});
	useEventListener(target,eventName,()=>listenerRef.current());
}
