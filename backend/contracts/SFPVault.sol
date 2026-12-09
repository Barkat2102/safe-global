// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20Min {
    function transfer(address to, uint256 value) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/**
 * SFPVault - holds the SFP that members can withdraw.
 *
 * Flow: the backend checks the member's income balance, then signs a one-time EIP-712 voucher
 * (id, to, amount, deadline). The member's own wallet calls claim() and pays the BNB gas.
 * The voucher is bound to msg.sender, can be used once, and expires at `deadline`.
 * The signer key can only authorise vouchers - it can never move funds by itself.
 */
contract SFPVault {
    IERC20Min public immutable token;
    address public owner;
    address public signer;
    bool public paused;
    mapping(bytes32 => bool) public claimed;

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant WITHDRAW_TYPEHASH =
        keccak256("Withdraw(bytes32 id,address to,uint256 amount,uint256 deadline)");

    event Claimed(bytes32 indexed id, address indexed to, uint256 amount);
    event SignerChanged(address indexed signer);
    event OwnerChanged(address indexed owner);
    event PausedChanged(bool paused);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address token_, address signer_) {
        require(token_ != address(0) && signer_ != address(0), "zero address");
        token = IERC20Min(token_);
        signer = signer_;
        owner = msg.sender;
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(DOMAIN_TYPEHASH, keccak256("SFPVault"), keccak256("1"), block.chainid, address(this))
        );
    }

    function claim(bytes32 id, uint256 amount, uint256 deadline, bytes calldata sig) external {
        require(!paused, "paused");
        require(!claimed[id], "already claimed");
        require(block.timestamp <= deadline, "voucher expired");
        require(amount > 0, "zero amount");

        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                domainSeparator(),
                keccak256(abi.encode(WITHDRAW_TYPEHASH, id, msg.sender, amount, deadline))
            )
        );
        require(_recover(digest, sig) == signer, "bad signature");

        claimed[id] = true;
        (bool ok, bytes memory ret) = address(token).call(
            abi.encodeWithSelector(IERC20Min.transfer.selector, msg.sender, amount)
        );
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "token transfer failed");
        emit Claimed(id, msg.sender, amount);
    }

    function _recover(bytes32 digest, bytes calldata sig) private pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) return address(0);
        if (v != 27 && v != 28) return address(0);
        return ecrecover(digest, v, r, s);
    }

    // ----- owner controls -----
    function setSigner(address s) external onlyOwner {
        require(s != address(0), "zero address");
        signer = s;
        emit SignerChanged(s);
    }

    function setPaused(bool p) external onlyOwner {
        paused = p;
        emit PausedChanged(p);
    }

    function transferOwnership(address o) external onlyOwner {
        require(o != address(0), "zero address");
        owner = o;
        emit OwnerChanged(o);
    }

    /// Owner can pull tokens back out (e.g. to rebalance liquidity).
    function rescue(address to, uint256 amount) external onlyOwner {
        require(token.transfer(to, amount), "transfer failed");
    }
}